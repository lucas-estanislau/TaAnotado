
import { supabase } from '../lib/supabase'

// Busca as movimentações do usuário
async function buscarTransacoes() {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) throw userError
  if (!user) throw new Error('Usuário não autenticado.')

  const { data, error } = await supabase
    .from('transactions')
    .select('id, customer_id, type, amount_cents, status, created_at')
    .eq('owner_id', user.id)

  if (error) throw error

  return data || []
}

// Calcula o saldo total a receber (somando o saldo em aberto de cada cliente)
export async function getTotalReceivable() {
  const transactions = await buscarTransacoes()

  const saldosPorCliente = transactions
    .filter(t => t.status === 'active')
    .reduce((acc, t) => {
      const key = String(t.customer_id)
      const delta =
        t.type === 'debt' ? Number(t.amount_cents) : -Number(t.amount_cents)
      acc[key] = (acc[key] || 0) + delta
      return acc
    }, {})

  const totalCentavos = Object.values(saldosPorCliente).reduce(
    (sum, saldoCliente) => sum + Math.max(0, saldoCliente),
    0
  )

  return totalCentavos / 100
}

// Busca métricas de um mês específico
export async function getMonthlyMetrics(ano, mes) {
  const inicio = new Date(ano, mes - 1, 1)
  const fim = new Date(ano, mes, 1)

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) throw userError
  if (!user) throw new Error('Usuário não autenticado.')

  const { data, error } = await supabase
    .from('transactions')
    .select('type, amount_cents')
    .eq('owner_id', user.id)
    .eq('status', 'active')
    .gte('created_at', inicio.toISOString())
    .lt('created_at', fim.toISOString())

  if (error) throw error

  const transactions = data || []

  const totalLancado = transactions
    .filter(t => t.type === 'debt')
    .reduce((total, t) => total + Number(t.amount_cents), 0)

  const totalRecebido = transactions
    .filter(t => t.type === 'payment')
    .reduce((total, t) => total + Number(t.amount_cents), 0)

  return {
    lancado: totalLancado / 100,
    recebido: totalRecebido / 100,
  }
}

// Busca as últimas movimentações
export async function getRecentTransactions(limite = 5) {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) throw userError
  if (!user) throw new Error('Usuário não autenticado.')

  const { data, error } = await supabase
    .from('transactions')
    .select(`
      id,
      customer_id,
      type,
      amount_cents,
      status,
      created_at,
      customers (
        name
      )
    `)
    .eq('owner_id', user.id)
    .order('created_at', { ascending: false })
    .limit(limite)

  if (error) throw error

  return data || []
}
