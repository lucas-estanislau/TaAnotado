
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

// Calcula o saldo total a receber
export async function getTotalReceivable() {
  const transactions = await buscarTransacoes()

  const saldo = transactions
    .filter(t => t.status === 'active')
    .reduce((total, t) => {
      return t.type === 'debt'
        ? total + Number(t.amount_cents)
        : total - Number(t.amount_cents)
    }, 0)

  return Math.max(0, saldo) / 100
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
