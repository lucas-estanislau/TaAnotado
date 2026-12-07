
import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Plus,
  Search,
  CircleAlert,
  Clock,
  CircleCheck,
  CalendarDays,
  ChevronRight,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { calcularSituacao } from '../services/overdueStatus'
import { formatarVencimento } from '../utils/dateUtils'

const FILTROS = [
  {
    id: 'atrasado',
    label: 'Em atraso',
    icon: CircleAlert,
    estilo: 'bg-red-50 text-red-700 border-red-200',
    ativo: 'ring-2 ring-red-500',
  },
  {
    id: 'em_aberto',
    label: 'No prazo',
    icon: Clock,
    estilo: 'bg-amber-50 text-amber-700 border-amber-200',
    ativo: 'ring-2 ring-amber-500',
  },
  {
    id: 'pago',
    label: 'Sem pendências',
    icon: CircleCheck,
    estilo: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    ativo: 'ring-2 ring-emerald-500',
  },
]

const ESTILOS_STATUS = {
  atrasado: {
    label: 'ATRASADO',
    card: 'bg-red-50 border-red-200 border-l-red-600',
    badge: 'bg-red-100 text-red-700',
    valor: 'text-red-600',
    info: 'text-red-600',
  },
  em_aberto: {
    label: 'NO PRAZO',
    card: 'bg-white border-slate-200 border-l-amber-500',
    badge: 'bg-amber-100 text-amber-700',
    valor: 'text-slate-900',
    info: 'text-slate-600',
  },
  pago: {
    label: 'SEM PENDÊNCIAS',
    card: 'bg-white border-slate-200 border-l-emerald-500',
    badge: 'bg-emerald-100 text-emerald-700',
    valor: 'text-emerald-600',
    info: 'text-slate-500',
  },
  sem_vencimento: {
    label: 'SEM VENCIMENTO',
    card: 'bg-white border-slate-200 border-l-slate-400',
    badge: 'bg-slate-100 text-slate-600',
    valor: 'text-slate-900',
    info: 'text-slate-500',
  },
}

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

          return {
            ...cliente,
            balance: situacao.saldo / 100,
            status: situacao.status,
            proximoVencimento: situacao.proximoVencimento,
            vencimentoMaisAntigo: situacao.vencimentoMaisAntigo,
            quantidadeAtrasados: situacao.quantidadeAtrasados,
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

  const indicadores = {
    atrasado: customers.filter(
      c => c.status === 'atrasado'
    ).length,

    em_aberto: customers.filter(
      c => c.status === 'em_aberto'
    ).length,

    pago: customers.filter(
      c => c.status === 'pago'
    ).length,

    sem_vencimento: customers.filter(
      c => c.status === 'sem_vencimento'
    ).length,
  }

  const prioridadeStatus = {
    atrasado: 0,
    em_aberto: 1,
    sem_vencimento: 2,
    pago: 3,
  }

  const listaFiltrada = customers
    .filter(c => {
      const matchNome = (c.name || '')
        .toLowerCase()
        .includes(busca.toLowerCase().trim())

      const matchStatus =
        filtro === 'todos' || c.status === filtro

      return matchNome && matchStatus
    })
    .sort((a, b) => {
      const prioridade =
        prioridadeStatus[a.status] -
        prioridadeStatus[b.status]

      if (prioridade !== 0) return prioridade

      if (a.status === 'atrasado') {
        const ordem = (a.vencimentoMaisAntigo || '9999-12-31')
          .localeCompare(b.vencimentoMaisAntigo || '9999-12-31')

        if (ordem !== 0) return ordem
      }

      if (a.status === 'em_aberto') {
        const ordem = (a.proximoVencimento || '9999-12-31')
          .localeCompare(b.proximoVencimento || '9999-12-31')

        if (ordem !== 0) return ordem
      }

      return (a.name || '').localeCompare(b.name || '', 'pt-BR')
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

        {/* Indicadores de situação financeira */}
        <div className="grid grid-cols-3 gap-2">
          {FILTROS.map((f) => {
            const Icone = f.icon
            const selecionado = filtro === f.id

            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={selecionado}
                onClick={() =>
                  setFiltro(selecionado ? 'todos' : f.id)
                }
                className={`min-w-0 min-h-28 rounded-xl border
          px-1.5 py-3 flex flex-col items-center
          justify-center gap-1.5 cursor-pointer
          transition-all ${f.estilo}
          ${selecionado ? f.ativo : ''}
        `}
              >
                <Icone size={22} strokeWidth={2} />

                <span className="text-2xl font-bold tabular-nums">
                  {loading ? '—' : indicadores[f.id]}
                </span>

                <span className="text-xs font-semibold text-center">
                  {f.label}
                </span>
              </button>
            )
          })}
        </div>

        {/* Identificação da listagem */}
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs font-semibold text-slate-500">
            {{
              todos: 'Todos os clientes',
              atrasado: 'Clientes em atraso',
              em_aberto: 'Clientes no prazo',
              pago: 'Clientes sem pendências',
              sem_vencimento: 'Clientes sem vencimento',
            }[filtro] || 'Clientes'}{' '}
            ({listaFiltrada.length})
          </p>

          {filtro !== 'todos' && (
            <button
              type="button"
              onClick={() => setFiltro('todos')}
              className="text-xs font-semibold text-blue-600
        hover:underline cursor-pointer"
            >
              Ver todos
            </button>
          )}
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
            listaFiltrada.map((cliente) => {
              const estilo =
                ESTILOS_STATUS[cliente.status] ||
                ESTILOS_STATUS.sem_vencimento

              let informacao = ''

              if (cliente.status === 'atrasado') {
                if (cliente.quantidadeAtrasados > 1) {
                  informacao = `${cliente.quantidadeAtrasados} cobranças vencidas`
                } else if (cliente.vencimentoMaisAntigo) {
                  informacao = `Venceu em ${formatarVencimento(
                    cliente.vencimentoMaisAntigo
                  )}`
                } else {
                  informacao = 'Possui fiado vencido'
                }
              }

              if (cliente.status === 'em_aberto') {
                informacao = cliente.proximoVencimento
                  ? `Próximo vencimento: ${formatarVencimento(
                    cliente.proximoVencimento
                  )}`
                  : 'Pagamento no prazo'
              }

              if (cliente.status === 'sem_vencimento') {
                informacao = 'Vencimento não informado'
              }

              return (
                <button
                  key={cliente.id}
                  type="button"
                  onClick={() => navigate(`/customers/${cliente.id}`)}
                  className={`w-full rounded-xl border border-l-4
            p-3.5 text-left shadow-xs cursor-pointer
            transition-colors hover:brightness-[0.98]
            ${estilo.card}`}
                >
                  {/* Nome e valor */}
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-bold text-slate-900 text-sm min-w-0 break-words">
                      {cliente.name}
                    </p>

                    {cliente.balance > 0 && (
                      <span
                        className={`font-bold text-base tabular-nums
                  shrink-0 ${estilo.valor}`}
                      >
                        {cliente.balance.toLocaleString('pt-BR', {
                          style: 'currency',
                          currency: 'BRL',
                        })}
                      </span>
                    )}
                  </div>

                  {/* Status */}
                  <div className="flex items-center justify-between mt-2">
                    <span
                      className={`inline-flex rounded-md px-2 py-1
                text-xs font-bold ${estilo.badge}`}
                    >
                      {estilo.label}
                    </span>

                    <ChevronRight
                      size={18}
                      className="text-slate-400 shrink-0"
                    />
                  </div>

                  {/* Informações de vencimento */}
                  {informacao && (
                    <div
                      className={`flex items-center gap-1.5
                mt-2 text-xs ${estilo.info}`}
                    >
                      <CalendarDays
                        size={14}
                        className="shrink-0"
                      />

                      <span>{informacao}</span>
                    </div>
                  )}
                </button>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
