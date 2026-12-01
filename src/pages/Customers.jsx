
import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { calcularSituacao } from '../services/overdueStatus'

const FILTROS = [
  { id: 'todos', label: 'Todos' },
  { id: 'em_aberto', label: 'Em Aberto' },
  { id: 'atrasado', label: 'Atrasado' },
  { id: 'pago', label: 'Pago' },
]

export default function Customers() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState(
    searchParams.get('status') || 'todos'
  )

  useEffect(() => {
    async function carregarClientes() {
      setLoading(true)

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError) throw userError
        if (!user) throw new Error('Usuário não autenticado.')

        const { data: clientes, error: customerError } = await supabase
          .from('customers')
          .select('*')
          .eq('owner_id', user.id)
          .order('name')

        if (customerError) throw customerError

        const { data: transacoes, error: txError } = await supabase
          .from('transactions')
          .select('*')
          .eq('owner_id', user.id)
          .eq('status', 'active')

        if (txError) throw txError

        const lista = (clientes || []).map((cliente) => {
          const lancamentos = (transacoes || []).filter(
            (t) => t.customer_id === cliente.id
          )

          const situacao = calcularSituacao(lancamentos)

          const mensagens = {
            pago: 'Sem pendências',
            em_aberto: 'Pagamento no prazo',
            atrasado: 'Possui fiado vencido',
            sem_vencimento: 'Vencimento não informado',
          }

          return {
            ...cliente,
            balance: situacao.saldo / 100,
            status: situacao.status,
            info: mensagens[situacao.status],
          }
        })

        setCustomers(lista)
      } catch (error) {
        console.error('Erro ao carregar clientes:', error)
        setCustomers([])
      } finally {
        setLoading(false)
      }
    }

    carregarClientes()
  }, [])

  const listaFiltrada = customers.filter((c) => {
    const matchNome = (c.name || '')
      .toLowerCase()
      .includes(busca.toLowerCase())

    if (filtro === 'todos') return matchNome

    if (filtro === 'em_aberto') {
      return matchNome && c.balance > 0
    }

    if (filtro === 'pago') {
      return matchNome && c.balance === 0
    }

    // O status atrasado ainda depende de uma regra de vencimento.
    if (filtro === 'atrasado') {
      return matchNome && c.status === 'atrasado'
    }

    return matchNome
  })

  return (
    <div>
      <header className="bg-white border-b border-slate-200 px-4 h-14 flex items-center justify-between sticky top-0 z-10">
        <h1 className="font-bold text-lg text-slate-900">Clientes</h1>

        <button
          onClick={() => navigate('/customers/new')}
          className="h-9 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Novo</span>
        </button>
      </header>

      <div className="p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />

          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar cliente por nome..."
            className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {FILTROS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFiltro(f.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${filtro === f.id
                ? 'bg-blue-600 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="space-y-2.5 pt-1">
          {loading ? (
            <p className="text-center text-sm text-slate-400 py-8">
              Carregando clientes...
            </p>
          ) : listaFiltrada.length === 0 ? (
            <p className="text-center text-sm text-slate-400 py-8">
              Nenhum cliente encontrado.
            </p>
          ) : (
            listaFiltrada.map((cliente) => (
              <div
                key={cliente.id}
                onClick={() => navigate(`/customers/${cliente.id}`)}
                className="bg-white rounded-xl border border-slate-200 p-3.5 flex items-center justify-between shadow-xs cursor-pointer hover:border-blue-300 transition-colors"
              >
                <div>
                  <p className="font-semibold text-slate-900 text-sm">
                    {cliente.name}
                  </p>

                  <p
                    className={`text-xs mt-0.5 ${cliente.status === 'atrasado'
                        ? 'text-red-600 font-semibold'
                        : 'text-slate-500'
                      }`}
                  >
                    {cliente.info}
                  </p>
                </div>

                <div>
                  {cliente.status === 'pago' ? (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-700 text-xs font-bold">
                      PAGO
                    </span>
                  ) : (
                    <span className="font-bold text-sm tabular-nums">
                      R$ {cliente.balance.toFixed(2).replace('.', ',')}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
