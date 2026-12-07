import { Link, useNavigate } from 'react-router-dom'
import {
  Plus,
  DollarSign,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  CircleAlert,
  CalendarDays,
  History,
} from 'lucide-react'
import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { calcularSituacao } from '../services/overdueStatus'
import {
  formatarDataLateral,
  formatarVencimento,
  agruparPorData,
} from '../utils/dateUtils'
import { getTransactionGroupStyles } from '../utils/transactionStyles'

function obterNomeUsuario(user) {
  const nomeCompleto =
    user?.user_metadata?.nome;

  if (nomeCompleto && nomeCompleto.trim()) {
    return nomeCompleto.trim().split(/\s+/)[0]
  }


  return 'bem-vindo(a)'
}

export default function Home() {
  const navigate = useNavigate()

  const [customers, setCustomers] = useState([])
  const [transactions, setTransactions] = useState([])
  const [totalReceivable, setTotalReceivable] = useState(0)
  const [overdueCustomersCount, setOverdueCustomersCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [userName, setUserName] = useState('')

  useEffect(() => {
    async function carregarDados() {
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if(userError) throw userError
        if(!user) {
          navigate('/login', { replace: true })
          return
        }

        setUserName(obterNomeUsuario(user))

        const { data: clientes, error: customerError } = await supabase
          .from('customers')
          .select('*')
          .eq('owner_id', user.id)

        if(customerError) throw customerError

        const { data: txs, error: txError } = await supabase
          .from('transactions')
          .select('*')
          .eq('owner_id', user.id)
          .order('created_at', { ascending: false })

        if(txError) throw txError

        const listaClientes = clientes || []
        const listaTransacoes = txs || []

        setCustomers(listaClientes)
        setTransactions(listaTransacoes)

        const ativas = listaTransacoes.filter(
          t => t.status === 'active'
        )

        let totalReceivableCentavos = 0
        let atrasadosCount = 0

        for(const cliente of listaClientes) {
          const movimentacoes = ativas.filter(
            t => String(t.customer_id) === String(cliente.id)
          )
          const situacao = calcularSituacao(movimentacoes)
          totalReceivableCentavos += situacao.saldo
          if(situacao.status === 'atrasado') {
            atrasadosCount += 1
          }
        }

        setTotalReceivable(totalReceivableCentavos / 100)
        setOverdueCustomersCount(atrasadosCount)
      } catch(error) {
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

  // Últimas 3 movimentações
  const recentTransactions = transactions
    .slice()
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 3)
    .map(t => {
      const cliente = customers.find(
        c => String(c.id) === String(t.customer_id)
      )

      const dataObj = new Date(t.created_at)

      return {
        ...t,
        customerName: cliente ? cliente.name : 'Cliente',
        dateKey: dataObj.toLocaleDateString('pt-BR'),
        subtitle: t.type === 'debt'
          ? 'Compra a fiado'
          : 'Pagamento recebido',
        amountFormatted: (Number(t.amount_cents) / 100).toLocaleString(
          'pt-BR',
          {
            style: 'currency',
            currency: 'BRL',
          }
        ),
      }
    })

  // Agrupar movimentações por data
  const groupedTransactions = agruparPorData(recentTransactions)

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
        <div className="mb-4">
          <h1 className="text-xl font-bold text-slate-900">
            {loading ? 'Olá...' : `Olá, ${userName}!`}
          </h1>
          <p className="text-xs text-slate-500">
            Acompanhe seus fiados e recebimentos do dia.
          </p>
        </div>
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
            <span className="flex items-center gap-2">
              <CircleAlert
                size={20}
                className="text-red-600 shrink-0"
              />

              <span>
                {overdueCustomersCount} cliente
                {overdueCustomersCount > 1 ? 's' : ''} atrasado
                {overdueCustomersCount > 1 ? 's' : ''}
              </span>
            </span>
            <ChevronRight size={20} className="text-slate-600 shrink-0" />
          </Link>
        ) : (
          <div className="bg-emerald-50 border-l-4 border-emerald-600 rounded-[10px] p-3 text-xs font-medium text-emerald-800 mb-5">
            Nenhum cliente com cobrança atrasada!
          </div>
        )}

        {/* Últimas movimentações */}
        <section>
          <h2 className="text-base font-bold text-slate-900 mb-3">
            Últimas Movimentações
          </h2>

          <div className="space-y-3">
            {loading ? (
              <p className="text-center text-sm text-slate-400 py-6">
                Carregando movimentações...
              </p>
            ) : recentTransactions.length === 0 ? (
              <p className="text-center text-sm text-slate-400 py-6">
                Nenhuma movimentação registrada ainda.
              </p>
            ) : (
              Object.entries(groupedTransactions).map(([dateKey, items], index) => {
                const dataLateral = formatarDataLateral(dateKey)
                const estilos = getTransactionGroupStyles(index)

                return (
                  <div
                    key={dateKey}
                    className={`flex rounded-xl border overflow-hidden shadow-xs ${estilos.grupo}`}
                  >
                    {/* Coluna lateral de data */}
                    <div className={`w-13 shrink-0 border-r flex flex-col items-center justify-center py-3
                      ${estilos.colunaData}`}>

                      <span className={`text-xl font-bold tabular-nums
  leading-none ${estilos.dia}`}>
                        {dataLateral.dia}
                      </span>

                      <span className={`text-[10px] font-bold mt-1 ${estilos.mes}`}>
                        {dataLateral.mes}
                      </span>

                      {dataLateral.ano && (
                        <span className={`text-[10px] mt-0.5 ${estilos.mes}`}>
                          {dataLateral.ano}
                        </span>
                      )}
                    </div>

                    {/* Movimentações do dia */}
                    <div className={`flex-1 min-w-0 divide-y ${estilos.divisoria}`}>
                      {items.map(item => {
                        const isDebt = item.type === 'debt'
                        const isCancelled = item.status === 'cancelled'

                        return (
                          <div
                            key={item.id}
                            className={`overflow-hidden ${isCancelled
                              ? 'bg-slate-50 opacity-75'
                              : estilos.movimentacao
                              }`}
                          >
                            {/* Informações principais */}
                            <div className="flex items-center justify-between
                      gap-2 p-3">

                              <div className="flex-1 min-w-0 space-y-1.5">

                                {/* Nome do cliente */}
                                <p className={`text-sm font-bold break-words ${isCancelled
                                  ? 'text-slate-400 line-through'
                                  : 'text-slate-900'
                                  }`}>
                                  {item.customerName}
                                </p>

                                {/* Tipo de movimentação */}
                                <span className={`inline-flex items-center
                          gap-1 px-2 py-1 rounded-md text-xs font-bold ${isCancelled
                                    ? 'bg-slate-200 text-slate-500 line-through'
                                    : isDebt
                                      ? 'bg-red-100 text-red-700'
                                      : 'bg-emerald-100 text-emerald-700'
                                  }`}
                                >
                                  {isDebt ? (
                                    <ArrowUp size={13} />
                                  ) : (
                                    <ArrowDown size={13} />
                                  )}

                                  {isDebt ? 'Compra a fiado' : 'Pagamento'}
                                </span>
                              </div>

                              {/* Valor */}
                              <span className={`font-bold text-sm
                        tabular-nums shrink-0 ${isCancelled
                                  ? 'text-slate-400 line-through'
                                  : isDebt
                                    ? 'text-red-600'
                                    : 'text-emerald-600'
                                }`}>
                                {item.amountFormatted}
                              </span>
                            </div>

                            {/* Faixa de vencimento */}
                            {isDebt && item.expires_at && !isCancelled && (
                              <div className={`px-3 py-2 flex items-center
  gap-1.5 ${estilos.vencimento}`}>

                                <CalendarDays
                                  size={14}
                                  className="text-slate-500 shrink-0"
                                />

                                <span className="text-xs text-slate-600">
                                  Vencimento em{' '}
                                  <strong className="font-semibold text-slate-700">
                                    {formatarVencimento(item.expires_at)}
                                  </strong>
                                </span>
                              </div>
                            )
                            }

                            {/* Lançamento cancelado */}
                            {isCancelled && (
                              <div className="bg-slate-200 px-3 py-2
                        text-xs font-medium text-slate-500">
                                Lançamento cancelado
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {/* Acesso ao histórico completo */}
          <Link
            to="/transactions"
            className="w-full min-h-12 mt-3 px-3 rounded-xl
      bg-white border border-slate-300
      text-slate-600 font-semibold text-sm
      hover:bg-slate-50 hover:border-slate-400
      transition-colors flex items-center
      justify-center gap-2"
          >
            <History size={18} />

            <span>Ver todas as movimentações</span>

            <ChevronRight size={16} />
          </Link>
        </section >
      </main >
    </div >
  )
}