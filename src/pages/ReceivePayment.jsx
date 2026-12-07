import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, X } from 'lucide-react'
import { supabase } from '../lib/supabase'

export default function ReceivePayment() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const preselectedId =
    searchParams.get('clienteId') || searchParams.get('customerId')

  const [customers, setCustomers] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)

  const [clienteSelecionado, setClienteSelecionado] = useState(null)
  const [valorCentavos, setValorCentavos] = useState(0)
  const [erro, setErro] = useState('')

  // 1. Busca clientes e transações ativas apenas do usuário logado
  useEffect(() => {
    let ativo = true

    async function carregarClientesDoUsuario() {
      setCarregando(true)
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError || !user) {
          if (ativo) setCustomers([])
          return
        }

        const [resCustomers, resTransactions] = await Promise.all([
          supabase
            .from('customers')
            .select('id, name, phone, owner_id')
            .eq('owner_id', user.id)
            .order('name', { ascending: true }),
          supabase
            .from('transactions')
            .select('customer_id, type, amount_cents')
            .eq('owner_id', user.id)
            .eq('status', 'active'),
        ])

        if (resCustomers.error) throw resCustomers.error
        if (resTransactions.error) throw resTransactions.error

        const txs = resTransactions.data || []

        const clientesComSaldo = (resCustomers.data || []).map((cliente) => {
          const saldoCentavos = txs
            .filter((t) => t.customer_id === cliente.id)
            .reduce((acc, t) => {
              return t.type === 'debt'
                ? acc + Number(t.amount_cents)
                : acc - Number(t.amount_cents)
            }, 0)

          const balanceCents = Math.max(0, saldoCentavos)

          return {
            ...cliente,
            balanceCents,
            balance: balanceCents / 100,
          }
        })

        if (ativo) {
          setCustomers(clientesComSaldo)

          // Seleciona o cliente da URL, ou o primeiro com saldo devedor
          const inicial =
            (preselectedId &&
              clientesComSaldo.find(
                (c) => String(c.id) === String(preselectedId)
              )) ||
            clientesComSaldo.find((c) => c.balanceCents > 0) ||
            null

          setClienteSelecionado(inicial)
        }
      } catch (err) {
        console.error('Erro ao carregar clientes para pagamento:', err)
        if (ativo) setErro('Não foi possível carregar seus clientes.')
      } finally {
        if (ativo) setCarregando(false)
      }
    }

    carregarClientesDoUsuario()

    return () => {
      ativo = false
    }
  }, [preselectedId])

  const saldoAtualCentavos = clienteSelecionado ? clienteSelecionado.balanceCents : 0
  const saldoAtual = saldoAtualCentavos / 100
  const saldoRestante = Math.max(0, saldoAtualCentavos - valorCentavos) / 100
  const valorExcedeSaldo = Boolean(clienteSelecionado) && valorCentavos > saldoAtualCentavos
  const botaoDesabilitado =
    salvando ||
    carregando ||
    !clienteSelecionado ||
    saldoAtualCentavos <= 0 ||
    valorCentavos <= 0 ||
    valorExcedeSaldo

  function formatarMoeda(centavos) {
    return (centavos / 100).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    })
  }

  function handleValorChange(e) {
    const apenasNumeros = e.target.value.replace(/\D/g, '')
    setValorCentavos(Number(apenasNumeros))
    if (erro) setErro('')
  }

  const handleQuitarTudo = () => {
    if (clienteSelecionado) {
      setValorCentavos(clienteSelecionado.balanceCents)
      setErro('')
    }
  }

  const handleConfirmar = async (e) => {
    e.preventDefault()

    if (!clienteSelecionado) {
      setErro('Selecione um cliente.')
      return
    }

    if (saldoAtualCentavos <= 0) {
      setErro('Este cliente não possui saldo devedor em aberto.')
      return
    }

    if (valorCentavos <= 0) {
      setErro('Informe um valor de pagamento válido.')
      return
    }

    if (valorCentavos > saldoAtualCentavos) {
      setErro('O valor recebido não pode ser maior que o saldo devedor atual.')
      return
    }

    setSalvando(true)
    setErro('')

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        throw new Error('Usuário não autenticado.')
      }

      // 2. Grava o pagamento diretamente na tabela transactions do Supabase
      const { error: txError } = await supabase
        .from('transactions')
        .insert([
          {
            owner_id: user.id,
            customer_id: clienteSelecionado.id,
            type: 'payment',
            amount_cents: valorCentavos,
            description: 'Pagamento recebido',
            status: 'active',
          },
        ])
        .select()

      if (txError) throw txError

      navigate(`/customers/${clienteSelecionado.id}`)
    } catch (err) {
      console.error('Erro ao registrar pagamento:', err)
      setErro(err?.message || 'Não foi possível registrar o pagamento.')
    } finally {
      setSalvando(false)
    }
  }

  const clientesDevedores = customers.filter((c) => c.balanceCents > 0)

  return (
    <div>
      <header className="bg-white border-b border-slate-200 px-4 h-14 flex items-center gap-3 sticky top-0 z-10">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="p-1.5 -ml-1.5 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-bold text-lg text-slate-900">Receber Pagamento</h1>
      </header>

      <form onSubmit={handleConfirmar} className="p-4 space-y-5">
        {/* Passo 1: Cliente Selecionado */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
          <label className="block text-sm font-bold text-slate-800">
            1. Cliente
          </label>

          {carregando ? (
            <p className="text-sm text-slate-500 py-2">Carregando clientes...</p>
          ) : clienteSelecionado ? (
            <div>
              <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <div>
                  <b className="text-slate-900 text-sm block">
                    {clienteSelecionado.name}
                  </b>
                  <span className="text-xs text-slate-500">
                    {clienteSelecionado.phone || 'Sem telefone'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setClienteSelecionado(null)
                    setValorCentavos(0)
                    setErro('')
                  }}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Pílula de Saldo Devedor Atual */}
              <div className="mt-3 p-3.5 bg-blue-50/70 border border-blue-100 rounded-xl">
                <span className="text-xs text-slate-500 font-medium block">
                  Saldo devedor atual
                </span>
                <span className="text-2xl font-bold text-blue-600 tabular-nums">
                  R$ {saldoAtual.toFixed(2).replace('.', ',')}
                </span>
              </div>
            </div>
          ) : clientesDevedores.length > 0 ? (
            <div className="space-y-1.5 max-h-48 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
              {clientesDevedores.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setClienteSelecionado(c)
                    setValorCentavos(0)
                    setErro('')
                  }}
                  className="w-full text-left p-3 hover:bg-slate-50 flex items-center justify-between cursor-pointer"
                >
                  <span className="font-medium text-sm text-slate-900">
                    {c.name}
                  </span>
                  <span className="text-xs font-bold text-red-600">
                    R$ {c.balance.toFixed(2).replace('.', ',')}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-2">
              Nenhum cliente com saldo em aberto.
            </p>
          )}
        </div>

        {/* Passo 2: Valor Recebido */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="payment-amount"
              className="text-sm font-bold text-slate-800"
            >
              2. Valor Recebido (R$)
            </label>

            <button
              type="button"
              onClick={handleQuitarTudo}
              disabled={!clienteSelecionado || saldoAtualCentavos <= 0}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Quitar tudo
            </button>
          </div>

          <input
            id="payment-amount"
            type="text"
            inputMode="numeric"
            value={formatarMoeda(valorCentavos)}
            onChange={handleValorChange}
            aria-invalid={valorExcedeSaldo}
            className={`w-full h-14 px-4 rounded-xl border text-2xl font-bold tabular-nums text-slate-900 focus:outline-none focus:ring-2 ${valorExcedeSaldo
                ? 'border-red-500 focus:ring-red-500'
                : 'border-slate-300 focus:ring-emerald-600'
              }`}
          />

          {valorExcedeSaldo && (
            <p
              role="alert"
              className="text-sm font-semibold text-red-600 bg-red-50 border border-red-200 px-3 py-2 rounded-xl"
            >
              Valor maior que a dívida. O cliente deve {formatarMoeda(saldoAtualCentavos)}.
            </p>
          )}

          <p className="text-xs text-slate-600 text-center pt-1">
            Saldo restante após pagamento:{' '}
            <b className="text-slate-900 tabular-nums">
              R$ {saldoRestante.toFixed(2).replace('.', ',')}
            </b>
          </p>
        </div>

        {erro && (
          <p className="text-sm font-medium text-red-600 bg-red-50 p-3 rounded-xl">
            {erro}
          </p>
        )}

        <button
          type="submit"
          disabled={botaoDesabilitado}
          className="w-full h-14 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <Check className="w-5 h-5" strokeWidth={2.5} />
          <span>{salvando ? 'REGISTRANDO...' : 'CONFIRMAR PAGAMENTO'}</span>
        </button>
      </form>
    </div>
  )
}
