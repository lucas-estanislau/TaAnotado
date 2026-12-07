import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Filter,
  CalendarDays,
} from 'lucide-react'
import DatePicker from 'react-datepicker'
import { ptBR } from 'date-fns/locale'
import { format, parseISO } from 'date-fns'
import 'react-datepicker/dist/react-datepicker.css'
import { supabase } from '../lib/supabase'
import {
  formatarDataLateral,
  formatarVencimento,
  agruparPorData,
} from '../utils/dateUtils'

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
            expires_at,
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
  const groupedTransactions = agruparPorData(transactions)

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
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${periodo === p.id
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
        <section className="space-y-3">
          {loading ? (
            <p className="text-center text-sm text-slate-400 py-8">
              Carregando histórico...
            </p>
          ) : transactions.length === 0 ? (
            <p className="text-center text-sm text-slate-400 py-8">
              Nenhuma movimentação encontrada para os filtros selecionados.
            </p>
          ) : (
            Object.entries(groupedTransactions).map(([dateKey, items]) => {
              const dataLateral = formatarDataLateral(dateKey)

              return (
                <div
                  key={dateKey}
                  className="flex rounded-xl border border-slate-200
            bg-white overflow-hidden shadow-xs"
                >
                  {/* Coluna lateral de data */}
                  <div
                    className="w-13 shrink-0 bg-slate-100
              border-r border-slate-200 flex flex-col
              items-center justify-center py-3"
                  >
                    <span className="text-xl font-bold text-slate-700 tabular-nums leading-none">
                      {dataLateral.dia}
                    </span>

                    <span className="text-[10px] font-bold text-slate-500 mt-1">
                      {dataLateral.mes}
                    </span>

                    {dataLateral.ano && (
                      <span className="text-[10px] text-slate-500 mt-0.5">
                        {dataLateral.ano}
                      </span>
                    )}
                  </div>

                  {/* Movimentações do dia */}
                  <div className="flex-1 min-w-0 divide-y divide-slate-200">
                    {items.map(item => {
                      const isDebt = item.type === 'debt'
                      const isCancelled = item.status === 'cancelled'
                      const customerName = item.customers?.name || 'Cliente'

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
                          onClick={() =>
                            navigate(`/customers/${item.customer_id}`)
                          }
                          className={`w-full block text-left overflow-hidden
                    cursor-pointer transition-colors ${isCancelled
                              ? 'bg-slate-50 opacity-75'
                              : 'bg-white hover:bg-slate-50'
                            }`}
                        >
                          {/* Informações principais */}
                          <div className="flex items-center gap-2 p-3">
                            <div className="flex-1 min-w-0 space-y-1.5">

                              {/* Nome do cliente */}
                              <p className={`text-sm font-bold break-words ${isCancelled
                                  ? 'text-slate-400 line-through'
                                  : 'text-slate-900'
                                }`}>
                                {customerName}
                              </p>

                              {/* Tipo de movimentação */}
                              <span
                                className={`inline-flex items-center gap-1
                          px-2 py-1 rounded-md text-xs font-bold ${isCancelled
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

                              {/* Descrição */}
                              {item.description && (
                                <p className={`text-xs break-words ${isCancelled
                                    ? 'text-slate-400 line-through'
                                    : 'text-slate-500'
                                  }`}>
                                  {item.description}
                                </p>
                              )}
                            </div>

                            {/* Valor */}
                            <span
                              className={`font-bold text-sm tabular-nums shrink-0 ${isCancelled
                                  ? 'text-slate-400 line-through'
                                  : isDebt
                                    ? 'text-red-600'
                                    : 'text-emerald-600'
                                }`}
                            >
                              {valorFormatado}
                            </span>

                            <ChevronRight
                              size={16}
                              className="text-slate-400 shrink-0"
                            />
                          </div>

                          {/* Faixa de vencimento */}
                          {isDebt && item.expires_at && !isCancelled && (
                            <div className="bg-slate-100 px-3 py-2
                      flex items-center gap-1.5">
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
                          )}

                          {/* Lançamento cancelado */}
                          {isCancelled && (
                            <div className="bg-slate-200 px-3 py-2
                      text-xs font-medium text-slate-500">
                              Lançamento cancelado
                            </div>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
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
