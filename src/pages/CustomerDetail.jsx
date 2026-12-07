
import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Plus,
  DollarSign,
  ArrowUp,
  ArrowDown,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  XCircle,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import {
  formatarDataLateral,
  formatarVencimento,
  agruparPorData,
} from '../utils/dateUtils'
import { getTransactionGroupStyles } from '../utils/transactionStyles'

export default function CustomerDetail() {
  const navigate = useNavigate()
  const { id } = useParams()

  const [cliente, setCliente] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [expandedTransactions, setExpandedTransactions] = useState([])
  const [notesExpanded, setNotesExpanded] = useState(false)

  function toggleTransaction(transactionId) {
    setExpandedTransactions(prev =>
      prev.includes(transactionId)
        ? prev.filter(id => id !== transactionId)
        : [...prev, transactionId]
    )
  }

  // Busca cliente e transações diretamente no Supabase
  useEffect(() => {
    let ativo = true

    async function carregarDados() {
      setLoading(true)

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError || !user) {
          throw new Error('Usuário não autenticado.')
        }

        const { data: customer, error: customerError } = await supabase
          .from('customers')
          .select('*')
          .eq('id', Number(id))
          .eq('owner_id', user.id)
          .maybeSingle()

        if (customerError) throw customerError

        if (!customer) {
          throw new Error('Nenhum cliente encontrado para esse ID e usuário.')
        }

        const { data: txs, error: txError } = await supabase
          .from('transactions')
          .select('*')
          .eq('customer_id', customer.id)
          .eq('owner_id', user.id)
          .order('created_at', { ascending: false })

        if (txError) throw txError

        if (!ativo) return

        const saldoCentavos = (txs || [])
          .filter((t) => t.status === 'active')
          .reduce((acc, t) => {
            return t.type === 'debt'
              ? acc + Number(t.amount_cents)
              : acc - Number(t.amount_cents)
          }, 0)

        setCliente({
          ...customer,
          balance: Math.max(0, saldoCentavos) / 100,
        })

        setTransactions(txs || [])
      } catch (err) {
        console.error('Erro ao carregar dados:', err)

        if (ativo) {
          setCliente(null)
          setTransactions([])
        }
      } finally {
        if (ativo) setLoading(false)
      }
    }

    carregarDados()

    return () => {
      ativo = false
    }
  }, [id])

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
        <div className="relative flex items-center justify-center">
          <div className="w-12 h-12 border-4 border-emerald-100 rounded-full"></div>
          <div className="absolute w-12 h-12 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
        </div>

        <div className="text-center">
          <p className="text-sm font-semibold text-gray-700">
            Carregando cliente
          </p>
          <p className="text-xs text-gray-400 mt-1">
            Estamos preparando tudo para você...
          </p>
        </div>
      </div>
    )
  }

  if (!cliente) {
    return <p className="p-4">Cliente não encontrado.</p>
  }

  const customerId = cliente.id

  // Histórico de lançamentos do cliente
  const historico = transactions

  const groupedTransactions = agruparPorData(historico)

  const saldoAtual = cliente.balance

  // Cancela lançamento no Supabase
  const handleCancelarLancamento = async (lancamentoId) => {
    if (
      !window.confirm(
        'Deseja cancelar este lançamento? Ele permanecerá no histórico como cancelado e o saldo será recalculado.'
      )
    ) {
      return
    }

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        throw new Error('Usuário não autenticado.')
      }

      const { error } = await supabase
        .from('transactions')
        .update({ status: 'cancelled' })
        .eq('id', lancamentoId)
        .eq('customer_id', customerId)
        .eq('owner_id', user.id)

      if (error) throw error

      // Atualiza o histórico e recalcula o saldo
      const novasTransactions = transactions.map((t) =>
        t.id === lancamentoId
          ? { ...t, status: 'cancelled' }
          : t
      )

      setTransactions(novasTransactions)

      const novoSaldoCentavos = novasTransactions
        .filter((t) => t.status === 'active')
        .reduce((acc, t) => {
          return t.type === 'debt'
            ? acc + Number(t.amount_cents)
            : acc - Number(t.amount_cents)
        }, 0)

      setCliente((prev) => ({
        ...prev,
        balance: Math.max(0, novoSaldoCentavos) / 100,
      }))
    } catch (err) {
      console.error('Erro ao cancelar lançamento:', err)
      alert(err?.message || 'Não foi possível cancelar o lançamento.')
    }
  }

  return (
    <div>
      <header className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/customers')}
            className="p-1.5 -ml-1.5 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div>
            <h1 className="font-bold text-base text-slate-900 leading-tight">
              {cliente.name}
            </h1>

            <p className="text-xs text-slate-500">
              {cliente.phone || 'Sem telefone'}
            </p>
          </div>
        </div>

        <button
          onClick={() => navigate(`/customers/${customerId}/editar`)}
          className="text-sm font-semibold text-blue-600 hover:underline px-2 py-1 cursor-pointer"
        >
          Editar
        </button>
      </header>

      <div className="p-4 space-y-4">

        {/* Saldo em Destaque */}
        <div className="bg-white rounded-2xl border-2 border-violet-200 p-4 shadow-xs">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Saldo Devedor Atual
          </p>

          <p className="text-3xl font-bold text-slate-900 mt-1 tabular-nums">
            R$ {saldoAtual.toFixed(2).replace('.', ',')}
          </p>

          {/* Limite Máximo Disponível */}
          <div className="mt-3 pt-3 border-t border-slate-100">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Limite Máximo Disponível
            </p>

            <p className="text-xl font-bold text-blue-600 mt-1 tabular-nums">
              {Number(cliente.max_available || 0).toLocaleString('pt-BR', {
                style: 'currency',
                currency: 'BRL',
              })}
            </p>
          </div>
          
            
          {cliente.notes && (
            <div className="mt-2 bg-slate-50 p-2.5 rounded-lg">
              <p className="text-xs text-slate-500 break-words whitespace-pre-line">
                <strong className="font-semibold text-slate-600">Obs:</strong>{' '}
                {notesExpanded || cliente.notes.length <= 60
                  ? cliente.notes
                  : `${cliente.notes.slice(0, 60)}...`}
              </p>

              {cliente.notes.length > 60 && (
                <button
                  type="button"
                  onClick={() => setNotesExpanded((prev) => !prev)}
                  className="mt-1 text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  {notesExpanded ? 'Ver menos' : 'Ver mais'}
                </button>
              )}
            </div>
          )}

        </div>

        {/* Botões de Ação */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => navigate(`/new-debt?customerId=${customerId}`)}
            className="h-12 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>NOVO FIADO</span>
          </button>

          <button
            onClick={() => navigate(`/receive-payment?customerId=${customerId}`)}
            className="h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
          >
            <DollarSign className="w-4 h-4" />
            <span>RECEBER</span>
          </button>
        </div>

        {/* Histórico de Lançamentos */}
        <section className="pt-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Histórico de Lançamentos
          </h2>

          <div className="space-y-4">
            {historico.length === 0 ? (
              <p className="text-center text-sm text-slate-400 py-6">
                Nenhum lançamento para este cliente.
              </p>
            ) : (
              Object.entries(groupedTransactions).map(([dateKey, items], index) => {
                const dataLateral = formatarDataLateral(dateKey)
                const estilos = getTransactionGroupStyles(index)

                return (
                  <div
                    key={dateKey}
                    className={`flex rounded-xl border
    overflow-hidden shadow-xs ${estilos.grupo}`}
                  >
                    {/* Coluna lateral de data */}
                    <div
                      className={`w-13 shrink-0 border-r flex flex-col
    items-center justify-center py-3 ${estilos.colunaData}`}
                    >
                      <span
                        className={`text-xl font-bold tabular-nums
      leading-none ${estilos.dia}`}
                      >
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
                        const isCompra = item.type === 'debt'
                        const isCancelled = item.status === 'cancelled'
                        const isExpanded = expandedTransactions.includes(item.id)

                        const dt = new Date(item.created_at)

                        const valorFormatado = (
                          Number(item.amount_cents) / 100
                        ).toLocaleString('pt-BR', {
                          style: 'currency',
                          currency: 'BRL',
                        })

                        return (
                          <div
                            key={item.id}
                            className={`overflow-hidden ${isCancelled
                              ? 'bg-slate-50 opacity-75'
                              : estilos.movimentacao
                              }`}
                          >

                            {/* Cabeçalho do lançamento */}
                            <button
                              type="button"
                              onClick={() => toggleTransaction(item.id)}
                              aria-expanded={isExpanded}
                              className={`w-full flex items-center gap-2 p-3.5
    cursor-pointer text-left transition-colors
    ${isCancelled ? 'hover:bg-slate-100' : estilos.hover}`}
                            >
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-bold ${isCancelled
                                  ? 'bg-slate-200 text-slate-500 line-through'
                                  : isCompra
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-emerald-100 text-emerald-700'
                                  }`}
                              >
                                {isCompra ? (
                                  <ArrowUp size={13} />
                                ) : (
                                  <ArrowDown size={13} />
                                )}

                                {isCompra ? 'Compra a fiado' : 'Pagamento'}
                              </span>

                              <span
                                className={`ml-auto font-bold text-sm tabular-nums ${isCancelled
                                  ? 'text-slate-400 line-through'
                                  : isCompra
                                    ? 'text-red-600'
                                    : 'text-emerald-600'
                                  }`}
                              >
                                {valorFormatado}
                              </span>

                              {isExpanded ? (
                                <ChevronUp
                                  size={17}
                                  className="text-slate-400 shrink-0"
                                />
                              ) : (
                                <ChevronDown
                                  size={17}
                                  className="text-slate-400 shrink-0"
                                />
                              )}
                            </button>

                            {/* Faixa de vencimento */}
                            {/* Faixa de vencimento */}
                            {isCompra && item.expires_at && !isCancelled && (
                              <div
                                className={`px-3.5 py-2 flex items-center
      gap-2 ${estilos.vencimento}`}
                              >
                                <CalendarDays
                                  size={15}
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

                            {/* Identificação de lançamento cancelado */}
                            {isCancelled && (
                              <div className="bg-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-500">
                                Lançamento cancelado
                              </div>
                            )}

                            {/* Detalhes expansíveis */}
                            {isExpanded && (
                              <div className="border-t border-slate-100 p-3.5 space-y-3">

                                <div className="flex justify-between gap-3 text-sm">
                                  <span className="text-slate-500">
                                    Data do lançamento
                                  </span>

                                  <span className="text-slate-700 font-medium">
                                    {dt.toLocaleDateString('pt-BR')}
                                  </span>
                                </div>

                                <div className="flex justify-between gap-3 text-sm">
                                  <span className="text-slate-500">
                                    Horário
                                  </span>

                                  <span className="text-slate-700 font-medium">
                                    {dt.toLocaleTimeString('pt-BR', {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </span>
                                </div>

                                <div className="text-sm">
                                  <span className="text-slate-500">
                                    Descrição
                                  </span>

                                  <p className="text-slate-700 mt-1 break-words">
                                    {item.description || 'Sem descrição'}
                                  </p>
                                </div>

                                {/* Botão de cancelamento */}
                                {!isCancelled && (
                                  <div className="pt-3 border-t border-slate-100">
                                    <button
                                      type="button"
                                      onClick={() => handleCancelarLancamento(item.id)}
                                      className="w-full min-h-11 px-3 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
                                    >
                                      <XCircle size={17} />
                                      Cancelar lançamento
                                    </button>
                                  </div>
                                )}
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
        </section>
      </div>
    </div>
  )
}