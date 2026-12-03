import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Filter,
} from 'lucide-react'
import DatePicker from 'react-datepicker'
import { ptBR } from 'date-fns/locale'
import { format, parseISO } from 'date-fns'
import 'react-datepicker/dist/react-datepicker.css'
import { supabase } from '../lib/supabase'

const PAGE_SIZE = 15

const PERIODOS = [
  { id: 'todos', label: 'Todo período' },
  { id: 'hoje', label: 'Hoje' },
  { id: '7dias', label: '7 dias' },
  { id: 'mes_atual', label: 'Este mês' },
  { id: 'personalizado', label: 'Personalizado' },
]

function calcularIntervaloPeriodo(periodo, dataInicio, dataFim) {
  const agora = new Date()

  if (periodo === 'hoje') {
    const inicio = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate())
    const fim = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1)
    return { inicioIso: inicio.toISOString(), fimIso: fim.toISOString() }
  }

  if (periodo === '7dias') {
    const inicio = new Date(
      agora.getFullYear(),
      agora.getMonth(),
      agora.getDate() - 6
    )
    const fim = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1)
    return { inicioIso: inicio.toISOString(), fimIso: fim.toISOString() }
  }

  if (periodo === 'mes_atual') {
    const inicio = new Date(agora.getFullYear(), agora.getMonth(), 1)
    const fim = new Date(agora.getFullYear(), agora.getMonth() + 1, 1)
    return { inicioIso: inicio.toISOString(), fimIso: fim.toISOString() }
  }

  if (periodo === 'personalizado') {
    let inicioIso = null
    let fimIso = null

    if (dataInicio) {
      const d = parseISO(dataInicio)
      inicioIso = new Date(d.getFullYear(), d.getMonth(), d.getDate()).toISOString()
    }

    if (dataFim) {
      const d = parseISO(dataFim)
      fimIso = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).toISOString()
    }

    return { inicioIso, fimIso }
  }

  return { inicioIso: null, fimIso: null }
}

export default function TransactionHistory() {
  const navigate = useNavigate()

  const [customers, setCustomers] = useState([])
  const [transactions, setTransactions] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [pagina, setPagina] = useState(1)

  const [clienteId, setClienteId] = useState('')
  const [periodo, setPeriodo] = useState('todos')
  const [dataInicio, setDataInicio] = useState('')
  const [dataFim, setDataFim] = useState('')

  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')

  // Carrega lista de clientes para o filtro
  useEffect(() => {
    let ativo = true

    async function carregarClientes() {
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError || !user) return

        const { data, error } = await supabase
          .from('customers')
          .select('id, name')
          .eq('owner_id', user.id)
          .order('name', { ascending: true })

        if (error) throw error
        if (ativo) setCustomers(data || [])
      } catch (err) {
        console.error('Erro ao carregar clientes para filtro:', err)
      }
    }

    carregarClientes()

    return () => {
      ativo = false
    }
  }, [])

  // Carrega transações paginadas e filtradas
  useEffect(() => {
    let ativo = true

    async function carregarTransacoes() {
      setLoading(true)
      setErro('')

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError || !user) {
          throw new Error('Usuário não autenticado.')
        }

        const from = (pagina - 1) * PAGE_SIZE
        const to = from + PAGE_SIZE - 1

        let query = supabase
          .from('transactions')
          .select(
            `
            id,
            customer_id,
            type,
            amount_cents,
            description,
            status,
            created_at,
            customers (
              name
            )
          `,
            { count: 'exact' }
          )
          .eq('owner_id', user.id)
          .order('created_at', { ascending: false })
          .range(from, to)

        if (clienteId) {
          query = query.eq('customer_id', Number(clienteId))
        }

        const { inicioIso, fimIso } = calcularIntervaloPeriodo(
          periodo,
          dataInicio,
          dataFim
        )

        if (inicioIso) {
          query = query.gte('created_at', inicioIso)
        }
        if (fimIso) {
          query = query.lt('created_at', fimIso)
        }

        const { data, count, error } = await query

        if (error) throw error

        if (ativo) {
          setTransactions(data || [])
          setTotalCount(count || 0)
        }
      } catch (err) {
        console.error('Erro ao carregar histórico:', err)
        if (ativo) {
          setErro('Não foi possível carregar o histórico de transações.')
          setTransactions([])
          setTotalCount(0)
        }
      } finally {
        if (ativo) setLoading(false)
      }
    }

    carregarTransacoes()

    return () => {
      ativo = false
    }
  }, [pagina, clienteId, periodo, dataInicio, dataFim])

  const totalPaginas = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))

  function handleTrocarCliente(novoId) {
    setClienteId(novoId)
    setPagina(1)
  }

  function handleTrocarPeriodo(novoPeriodo) {
    setPeriodo(novoPeriodo)
    if (novoPeriodo !== 'personalizado') {
      setDataInicio('')
      setDataFim('')
    }
    setPagina(1)
  }

  return (
    <div>
      <header className="bg-white border-b border-slate-200 px-4 h-14 flex items-center gap-3 sticky top-0 z-10">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="p-1.5 -ml-1.5 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
          aria-label="Voltar"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <h1 className="font-bold text-lg text-slate-900">
          Histórico de Transações
        </h1>
      </header>

      <div className="p-4 space-y-4">
        {/* Filtros */}
        <section className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Filter className="w-3.5 h-3.5" />
            <span>Filtros</span>
          </div>

          <div>
            <label
              htmlFor="filter-customer"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              Cliente
            </label>
            <select
              id="filter-customer"
              value={clienteId}
              onChange={(e) => handleTrocarCliente(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="">Todos os clientes</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-600 mb-1.5">
              Período
            </span>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {PERIODOS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleTrocarPeriodo(p.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    periodo === p.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {periodo === 'personalizado' && (
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div>
                <label
                  htmlFor="filter-start"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  De
                </label>
                <DatePicker
                  id="filter-start"
                  selected={dataInicio ? parseISO(dataInicio) : null}
                  onChange={(date) => {
                    setDataInicio(date ? format(date, 'yyyy-MM-dd') : '')
                    setPagina(1)
                  }}
                  dateFormat="dd/MM/yyyy"
                  locale={ptBR}
                  placeholderText="DD/MM/AAAA"
                  isClearable
                  wrapperClassName="w-full"
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="filter-end"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Até
                </label>
                <DatePicker
                  id="filter-end"
                  selected={dataFim ? parseISO(dataFim) : null}
                  onChange={(date) => {
                    setDataFim(date ? format(date, 'yyyy-MM-dd') : '')
                    setPagina(1)
                  }}
                  dateFormat="dd/MM/yyyy"
                  locale={ptBR}
                  placeholderText="DD/MM/AAAA"
                  minDate={dataInicio ? parseISO(dataInicio) : undefined}
                  isClearable
                  wrapperClassName="w-full"
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>
          )}
        </section>

        {/* Contagem e erro */}
        {!loading && !erro && (
          <p className="text-xs font-semibold text-slate-500 px-1">
            {totalCount}{' '}
            {totalCount === 1 ? 'movimentação encontrada' : 'movimentações encontradas'}
          </p>
        )}

        {erro && (
          <p
            role="alert"
            className="text-sm font-medium text-red-600 bg-red-50 border border-red-200 p-3 rounded-xl"
          >
            {erro}
          </p>
        )}

        {/* Lista de transações */}
        <section className="space-y-2.5">
          {loading ? (
            <p className="text-center text-sm text-slate-400 py-8">
              Carregando histórico...
            </p>
          ) : transactions.length === 0 ? (
            <p className="text-center text-sm text-slate-400 py-8">
              Nenhuma movimentação encontrada para os filtros selecionados.
            </p>
          ) : (
            transactions.map((item) => {
              const isDebt = item.type === 'debt'
              const isCancelled = item.status === 'cancelled'
              const customerName = item.customers?.name || 'Cliente'

              const dt = new Date(item.created_at)
              const dataFormatada = dt.toLocaleDateString('pt-BR', {
                day: '2-digit',
                month: '2-digit',
                year: '2-digit',
              })
              const horaFormatada = dt.toLocaleTimeString('pt-BR', {
                hour: '2-digit',
                minute: '2-digit',
              })

              const valorFormatado = (
                Number(item.amount_cents) / 100
              ).toLocaleString('pt-BR', {
                style: 'currency',
                currency: 'BRL',
              })

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(`/customers/${item.customer_id}`)}
                  className={`w-full text-left bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs flex items-center gap-3 cursor-pointer hover:border-blue-300 transition-colors ${
                    isCancelled ? 'opacity-70 bg-slate-50' : ''
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      isCancelled
                        ? 'bg-slate-200 text-slate-500'
                        : isDebt
                          ? 'bg-red-100 text-red-600'
                          : 'bg-emerald-100 text-emerald-600'
                    }`}
                  >
                    {isDebt ? (
                      <ArrowUp size={20} strokeWidth={2.5} />
                    ) : (
                      <ArrowDown size={20} strokeWidth={2.5} />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <b
                        className={`text-[15px] font-bold truncate ${
                          isCancelled
                            ? 'line-through text-slate-500'
                            : 'text-slate-900'
                        }`}
                      >
                        {customerName}
                      </b>

                      {isCancelled && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 text-[10px] font-bold uppercase shrink-0">
                          Cancelado
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-500 truncate">
                      {isDebt ? 'Compra' : 'Pagamento'} • {dataFormatada},{' '}
                      {horaFormatada}
                    </p>

                    {item.description && (
                      <p
                        className={`text-xs truncate mt-0.5 ${
                          isCancelled
                            ? 'line-through text-slate-400'
                            : 'text-slate-600'
                        }`}
                      >
                        {item.description}
                      </p>
                    )}
                  </div>

                  <span
                    className={`font-bold tabular-nums text-[15px] shrink-0 ${
                      isCancelled
                        ? 'line-through text-slate-400'
                        : isDebt
                          ? 'text-red-600'
                          : 'text-emerald-600'
                    }`}
                  >
                    {valorFormatado}
                  </span>
                </button>
              )
            })
          )}
        </section>

        {/* Paginação */}
        {!loading && totalCount > PAGE_SIZE && (
          <div className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center justify-between shadow-xs">
            <button
              type="button"
              disabled={pagina <= 1}
              onClick={() => setPagina((p) => Math.max(1, p - 1))}
              className="h-9 px-3 rounded-lg text-sm font-semibold text-blue-600 hover:bg-slate-50 disabled:text-slate-300 disabled:hover:bg-transparent flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Anterior</span>
            </button>

            <span className="text-xs font-semibold text-slate-600 tabular-nums">
              Página {pagina} de {totalPaginas}
            </span>

            <button
              type="button"
              disabled={pagina >= totalPaginas}
              onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
              className="h-9 px-3 rounded-lg text-sm font-semibold text-blue-600 hover:bg-slate-50 disabled:text-slate-300 disabled:hover:bg-transparent flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Próxima</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
