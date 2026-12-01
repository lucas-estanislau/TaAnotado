import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import DatePicker from 'react-datepicker'
import { ptBR } from 'date-fns/locale'
import { format, parseISO } from 'date-fns'
import 'react-datepicker/dist/react-datepicker.css'

export default function NewDebt() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const preSelectedCustomerId = searchParams.get('customerId')

  // Estados dos clientes vindos do Supabase
  const [clientesUsuario, setClientesUsuario] = useState([])
  const [carregandoClientes, setCarregandoClientes] = useState(true)

  // Estados do formulário
  const [buscaCliente, setBuscaCliente] = useState('')
  const [clienteSelecionado, setClienteSelecionado] = useState(null)
  const [mostrarDropdown, setMostrarDropdown] = useState(false)
  const [valorCentavos, setValorCentavos] = useState(0)
  const [descricao, setDescricao] = useState('')
  const [dataVencimento, setDataVencimento] = useState('')

  // Estados de controle e validação
  const [erros, setErros] = useState({ cliente: '', valor: '', geral: '' })
  const [salvando, setSalvando] = useState(false)

  // Busca no Supabase os clientes e calcula o saldo atual de cada um
  useEffect(() => {
    let ativo = true

    async function carregarClientesESaldos() {
      setCarregandoClientes(true)
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError || !user) {
          if (ativo) setClientesUsuario([])
          return
        }

        const [resCustomers, resTransactions] = await Promise.all([
          supabase
            .from('customers')
            .select('id, name, owner_id')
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
                ? acc + t.amount_cents
                : acc - t.amount_cents
            }, 0)

          return {
            ...cliente,
            saldoAtual: Math.max(0, saldoCentavos) / 100,
          }
        })

        if (ativo) {
          setClientesUsuario(clientesComSaldo)
        }
      } catch (err) {
        console.error('Erro ao buscar clientes do usuário:', err)
      } finally {
        if (ativo) setCarregandoClientes(false)
      }
    }

    carregarClientesESaldos()

    return () => {
      ativo = false
    }
  }, [])

  // Seleciona automaticamente se vier ?customerId= na URL
  useEffect(() => {
    if (preSelectedCustomerId && clientesUsuario.length > 0) {
      const encontrado = clientesUsuario.find(
        (c) => String(c.id) === String(preSelectedCustomerId)
      )
      if (encontrado) {
        setClienteSelecionado(encontrado)
      }
    }
  }, [preSelectedCustomerId, clientesUsuario])

  // Filtra os clientes do usuário conforme digitação
  const clientesFiltrados = useMemo(() => {
    const termo = buscaCliente.trim().toLowerCase()
    if (!termo) return clientesUsuario
    return clientesUsuario.filter((c) =>
      c.name.toLowerCase().includes(termo)
    )
  }, [buscaCliente, clientesUsuario])

  // Formata centavos para R$ 0,00
  function formatarMoeda(centavos) {
    return (centavos / 100).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    })
  }

  // Máscara monetária em centavos
  function handleValorChange(e) {
    const apenasNumeros = e.target.value.replace(/\D/g, '')
    setValorCentavos(Number(apenasNumeros))
    if (erros.valor) setErros((prev) => ({ ...prev, valor: '' }))
  }

  function handleSelecionarCliente(cliente) {
    setClienteSelecionado(cliente)
    setBuscaCliente('')
    setMostrarDropdown(false)
    if (erros.cliente) setErros((prev) => ({ ...prev, cliente: '' }))
  }

  async function handleSalvar(e) {
    e.preventDefault()

    const novosErros = { cliente: '', valor: '', geral: '' }
    let temErro = false

    if (!clienteSelecionado) {
      novosErros.cliente = 'Selecione um cliente para lançar o fiado.'
      temErro = true
    }

    if (valorCentavos <= 0) {
      novosErros.valor = 'Informe um valor maior que R$ 0,00.'
      temErro = true
    }

    if (!dataVencimento) {
      novosErros.geral = 'Informe a data de vencimento.'
      temErro = true
    }

    if (temErro) {
      setErros(novosErros)
      return
    }

    setSalvando(true)
    setErros({ cliente: '', valor: '', geral: '' })

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        throw new Error('Usuário não autenticado.')
      }

      const { error: txError } = await supabase
        .from('transactions')
        .insert([
          {
            owner_id: user.id,
            customer_id: clienteSelecionado.id,
            type: 'debt',
            amount_cents: valorCentavos,
            description: descricao.trim() || null,
            expires_at: dataVencimento,
            status: 'active',
          },
        ])
        .select()

      if (txError) throw txError

      navigate(`/customers/${clienteSelecionado.id}`)
    } catch (err) {
      console.error('Erro detalhado ao registrar fiado:', err)
      setErros((prev) => ({
        ...prev,
        geral: err?.message || 'Não foi possível salvar o fiado. Tente novamente.',
      }))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 pt-4 pb-24 text-slate-900">
      {/* Cabeçalho (.hd) igual ao protótipo */}
      <header className="mb-4 flex min-h-[44px] items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="cursor-pointer border-0 bg-transparent text-[15px] font-bold text-blue-600 hover:text-blue-700"
        >
          ← Voltar
        </button>
        <h1 className="text-[20px] font-extrabold text-blue-600">
          Novo Fiado
        </h1>
        <span className="w-[60px]" />
      </header>

      {/* Card principal (.card) */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
        <form noValidate onSubmit={handleSalvar}>
          {erros.geral && (
            <div
              role="alert"
              className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-600"
            >
              {erros.geral}
            </div>
          )}

          {/* 1. Cliente */}
          <label
            htmlFor="customer-search"
            className="mt-0 mb-1.5 block text-sm font-semibold text-slate-900"
          >
            1. Cliente
          </label>

          {clienteSelecionado ? (
            <div className="flex h-12 w-full items-center justify-between rounded-xl border-[1.5px] border-slate-300 bg-white px-3.5">
              <div className="truncate text-base">
                <b className="text-slate-900">{clienteSelecionado.name}</b>{' '}
                <span className="text-[13px] text-slate-500">
                  (Saldo atual:{' '}
                  {formatarMoeda(Math.round(clienteSelecionado.saldoAtual * 100))}
                  )
                </span>
              </div>
              <button
                type="button"
                onClick={() => setClienteSelecionado(null)}
                aria-label="Remover cliente selecionado"
                className="ml-2 cursor-pointer text-lg font-bold text-slate-500 hover:text-slate-800"
              >
                ✕
              </button>
            </div>
          ) : (
            <div>
              <input
                id="customer-search"
                type="text"
                value={buscaCliente}
                onFocus={() => setMostrarDropdown(true)}
                onChange={(e) => {
                  setBuscaCliente(e.target.value)
                  setMostrarDropdown(true)
                  if (erros.cliente)
                    setErros((prev) => ({ ...prev, cliente: '' }))
                }}
                placeholder={
                  carregandoClientes
                    ? 'Carregando clientes...'
                    : '🔍  Buscar nome do cliente...'
                }
                autoComplete="off"
                className={`h-12 w-full rounded-xl border-[1.5px] bg-white px-3.5 text-base font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none ${erros.cliente
                  ? 'border-red-600'
                  : 'border-slate-300 focus:border-blue-600'
                  }`}
              />

              {/* Dropdown (.drop) igual ao protótipo */}
              {mostrarDropdown && (
                <div className="mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
                    {carregandoClientes ? (
                      <div className="p-3.5 text-[15px] text-slate-500">
                        Carregando clientes...
                      </div>
                    ) : clientesFiltrados.length > 0 ? (
                      clientesFiltrados.map((cliente) => (
                        <button
                          key={cliente.id}
                          type="button"
                          onClick={() => handleSelecionarCliente(cliente)}
                          className="block w-full cursor-pointer p-3.5 text-left text-[15px] text-slate-900 hover:bg-slate-50"
                        >
                          {cliente.name}{' '}
                          <span className="text-[13px] text-slate-500">
                            (Saldo atual:{' '}
                            {formatarMoeda(Math.round(cliente.saldoAtual * 100))}
                            )
                          </span>
                        </button>
                      ))
                    ) : (
                      <div className="p-3.5 text-[15px] text-slate-500">
                        Nenhum cliente encontrado.
                      </div>
                    )}
                  </div>

                  {/* Botão roxo (.nw) igual ao protótipo */}
                  <button
                    type="button"
                    onClick={() => navigate('/customers/new')}
                    className="w-full cursor-pointer bg-violet-600 p-3.5 text-center text-[15px] font-bold text-white hover:bg-violet-700"
                  >
                    ＋ Cadastrar novo cliente
                  </button>
                </div>
              )}
            </div>
          )}

          {erros.cliente && (
            <p role="alert" className="mt-1 text-sm text-red-600">
              {erros.cliente}
            </p>
          )}

          {/* 2. Valor (R$) */}
          <label
            htmlFor="amount"
            className="mt-3.5 mb-1.5 block text-sm font-semibold text-slate-900"
          >
            2. Valor (R$)
          </label>
          <input
            id="amount"
            type="text"
            inputMode="numeric"
            value={formatarMoeda(valorCentavos)}
            onChange={handleValorChange}
            className={`h-16 w-full rounded-xl border-[1.5px] bg-white px-3.5 text-[28px] font-extrabold tabular-nums text-slate-900 focus:outline-none ${erros.valor
              ? 'border-red-600'
              : 'border-slate-300 focus:border-blue-600'
              }`}
          />
          {erros.valor && (
            <p role="alert" className="mt-1 text-sm text-red-600">
              {erros.valor}
            </p>
          )}

          {/* 3. Descrição (opcional) */}
          <label
            htmlFor="description"
            className="mt-3.5 mb-1.5 block text-sm font-semibold text-slate-900"
          >
            3. Descrição (opcional)
          </label>
          <input
            id="description"
            type="text"
            placeholder="Ex: Pão, leite e café"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            className="h-12 w-full rounded-xl border-[1.5px] border-slate-300 bg-white px-3.5 text-base font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />

          {/* 4. Data de vencimento */}
          <label
            htmlFor="expires-at"
            className="mt-3.5 mb-1.5 block text-sm font-semibold text-slate-900"
          >
            4. Data de vencimento
          </label>

          <DatePicker
            id="expires-at"
            selected={
              dataVencimento ? parseISO(dataVencimento) : null
            }
            onChange={(date) =>
              setDataVencimento(
                date ? format(date, 'yyyy-MM-dd') : ''
              )
            }
            dateFormat="dd/MM/yyyy"
            locale={ptBR}
            placeholderText="DD/MM/AAAA"
            minDate={new Date()}
            wrapperClassName="w-full"
            className="h-12 w-full rounded-xl border-[1.5px] border-slate-300 bg-white px-3.5 text-base focus:outline-none focus:border-blue-600"
          />

          {/* Botão vermelho CONFIRMAR FIADO igual ao protótipo */}
          <button
            type="submit"
            disabled={salvando}
            className="mt-[22px] h-[52px] w-full cursor-pointer rounded-xl bg-red-600 text-base font-bold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {salvando ? 'REGISTRANDO...' : 'CONFIRMAR FIADO'}
          </button>
        </form>
      </section>
    </div>
  )
}