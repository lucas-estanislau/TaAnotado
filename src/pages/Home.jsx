import { Link, useNavigate } from 'react-router-dom'
import {
  Plus,
  DollarSign,
  ChevronRight,
  ArrowUp,
  ArrowDown,
} from 'lucide-react'
import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'

export default function Home() {
  const navigate = useNavigate()

  const [customers, setCustomers] = useState([])
  const [transactions, setTransactions] = useState([])
  const [totalReceivable, setTotalReceivable] = useState(0)
  const [overdueCustomersCount, setOverdueCustomersCount] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function carregarDados() {
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError) throw userError
        if (!user) {
          navigate('/login', { replace: true })
          return
        }

        const { data: clientes, error: customerError } = await supabase
          .from('customers')
          .select('*')
          .eq('owner_id', user.id)

        if (customerError) throw customerError

        const { data: txs, error: txError } = await supabase
          .from('transactions')
          .select('*')
          .eq('owner_id', user.id)
          .order('created_at', { ascending: false })

        if (txError) throw txError

        const listaClientes = clientes || []
        const listaTransacoes = txs || []

        setCustomers(listaClientes)
        setTransactions(listaTransacoes)

        const ativas = listaTransacoes.filter(
          t => t.status === 'active'
        )

        const saldoTotal = ativas.reduce((acc, t) => {
          return t.type === 'debt'
            ? acc + Number(t.amount_cents)
            : acc - Number(t.amount_cents)
        }, 0)

        setTotalReceivable(Math.max(0, saldoTotal) / 100)

        // Clientes com fiado há mais de 60 dias
        const limite = new Date()
        limite.setDate(limite.getDate() - 60)

        const atrasados = listaClientes.filter(cliente => {
          const movimentacoes = ativas.filter(
            t => String(t.customer_id) === String(cliente.id)
          )

          const saldoCliente = movimentacoes.reduce((acc, t) => {
            return t.type === 'debt'
              ? acc + Number(t.amount_cents)
              : acc - Number(t.amount_cents)
          }, 0)

          const fiadoAntigo = movimentacoes.some(
            t =>
              t.type === 'debt' &&
              new Date(t.created_at) < limite
          )

          return saldoCliente > 0 && fiadoAntigo
        })

        setOverdueCustomersCount(atrasados.length)
      } catch (error) {
        console.error('Erro ao carregar dados:', error)
      } finally {
        setLoading(false)
      }
    }

    carregarDados()
  }, [navigate])

  async function handleLogout() {
    await supabase.auth.signOut()
    navigate('/login', { replace: true })
  }

  // Últimas 5 movimentações
  const recentTransactions = transactions
    .slice()
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 5)
    .map(t => {
      const cliente = customers.find(
        c => String(c.id) === String(t.customer_id)
      )

      const dataObj = new Date(t.created_at)

      const dataFormatada = dataObj.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
      })

      const horaFormatada = dataObj.toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      })

      return {
        ...t,
        customerName: cliente ? cliente.name : 'Cliente',
        subtitle: `${t.type === 'debt' ? 'Compra' : 'Pagamento'} • ${dataFormatada}, ${horaFormatada}`,
        amountFormatted: (Number(t.amount_cents) / 100).toLocaleString(
          'pt-BR',
          {
            style: 'currency',
            currency: 'BRL',
          }
        ),
      }
    })

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-4 h-14 flex items-center justify-between">
        <span className="text-blue-600 text-xl font-extrabold tracking-tight">
          TaAnotado
        </span>

        <button
          type="button"
          onClick={handleLogout}
          className="text-slate-500 hover:text-slate-700 text-sm font-semibold cursor-pointer"
        >
          Sair
        </button>
      </header>

      <main className="p-4">
        {/* Total a receber */}
        <section className="rounded-2xl p-5 text-white bg-gradient-to-br from-blue-600 to-purple-600 shadow-sm">
          <p className="text-xs font-semibold tracking-wider opacity-90 uppercase">
            Total a Receber
          </p>

          <p className="text-4xl font-bold tabular-nums mt-1">
            {loading
              ? 'Carregando...'
              : totalReceivable.toLocaleString('pt-BR', {
                  style: 'currency',
                  currency: 'BRL',
                })}
          </p>
        </section>

        {/* Ações rápidas */}
        <section className="flex gap-3 my-4">
          <Link
            to="/new-debt"
            className="flex-1 h-14 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-[15px] flex items-center justify-center gap-1.5 transition-colors"
          >
            <Plus size={20} strokeWidth={2.5} />
            <span>NOVO FIADO</span>
          </Link>

          <Link
            to="/receive-payment"
            className="flex-1 h-14 rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold text-[15px] flex items-center justify-center gap-1.5 transition-colors"
          >
            <DollarSign size={20} strokeWidth={2.5} />
            <span>RECEBER</span>
          </Link>
        </section>

        {/* Clientes atrasados */}
        {loading ? (
          <p className="text-sm text-slate-400 mb-5">
            Carregando cobranças...
          </p>
        ) : overdueCustomersCount > 0 ? (
          <Link
            to="/customers?status=atrasado"
            className="bg-amber-100 border-l-4 border-red-600 rounded-[10px] p-3.5 text-sm font-semibold text-slate-900 flex items-center justify-between mb-5 hover:bg-amber-200/70 transition-colors"
          >
            <span>
              {overdueCustomersCount} cliente
              {overdueCustomersCount > 1 ? 's' : ''} atrasado
              {overdueCustomersCount > 1 ? 's' : ''} (há mais de 60 dias)
            </span>
            <ChevronRight size={20} className="text-slate-600 shrink-0" />
          </Link>
        ) : (
          <div className="bg-emerald-50 border-l-4 border-emerald-600 rounded-[10px] p-3 text-xs font-medium text-emerald-800 mb-5">
            Nenhum cliente com cobrança atrasada há mais de 60 dias!
          </div>
        )}

        {/* Últimas movimentações */}
        <section>
          <h2 className="text-base font-bold text-slate-900 mb-2.5">
            Últimas Movimentações
          </h2>

          <div className="space-y-2.5">
            {loading ? (
              <p className="text-center text-sm text-slate-400 py-6">
                Carregando movimentações...
              </p>
            ) : recentTransactions.length === 0 ? (
              <p className="text-center text-sm text-slate-400 py-6">
                Nenhuma movimentação registrada ainda.
              </p>
            ) : (
              recentTransactions.map(item => {
                const isDebt = item.type === 'debt'
                const isCancelled = item.status === 'cancelled'

                return (
                  <div
                    key={item.id}
                    className={`bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs flex items-center gap-3 ${
                      isCancelled ? 'opacity-60 bg-slate-50' : ''
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        isCancelled
                          ? 'bg-slate-200 text-slate-500'
                          : isDebt
                          ? 'bg-red-100 text-red-600'
                          : 'bg-green-100 text-green-600'
                      }`}
                    >
                      {isDebt ? (
                        <ArrowUp size={20} strokeWidth={2.5} />
                      ) : (
                        <ArrowDown size={20} strokeWidth={2.5} />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <b
                        className={`block text-[15px] font-bold text-slate-900 truncate ${
                          isCancelled ? 'line-through text-slate-500' : ''
                        }`}
                      >
                        {item.customerName}
                      </b>

                      <span className="text-[13px] text-slate-500">
                        {item.subtitle} {isCancelled ? '(CANCELADO)' : ''}
                      </span>
                    </div>

                    <span
                      className={`font-bold tabular-nums text-[15px] ${
                        isCancelled
                          ? 'line-through text-slate-400'
                          : isDebt
                          ? 'text-red-600'
                          : 'text-green-600'
                      }`}
                    >
                      {item.amountFormatted}
                    </span>
                  </div>
                )
              })
            )}
          </div>

          <Link
            to="/customers"
            className="w-full h-12 mt-3 rounded-xl bg-white border-[1.5px] border-blue-600 text-blue-600 font-bold text-base hover:bg-blue-50 transition-colors flex items-center justify-center"
          >
            Ver todos os clientes
          </Link>
        </section>
      </main>
    </div>
  )
}
