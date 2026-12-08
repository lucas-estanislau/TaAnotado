
import { supabase } from '../lib/supabase'

const TZ_SAO_PAULO = 'America/Sao_Paulo'

function getSaoPauloDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ_SAO_PAULO,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)

  const map = Object.fromEntries(parts.map(p => [p.type, p.value]))
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
  }
}

function getSaoPauloWallClockAsUtcMs(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ_SAO_PAULO,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date)

  const map = Object.fromEntries(parts.map(p => [p.type, p.value]))
  const hour = Number(map.hour) === 24 ? 0 : Number(map.hour)

  return Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    hour,
    Number(map.minute),
    Number(map.second)
  )
}

// Converte 00:00:00 do calendário em America/Sao_Paulo para o instante UTC exato
function saoPauloMidnightToUtc(year, month, day) {
  const targetUtcMs = Date.UTC(year, month - 1, day, 0, 0, 0)
  const offset1 = getSaoPauloWallClockAsUtcMs(new Date(targetUtcMs)) - targetUtcMs
  const candidate = targetUtcMs - offset1
  const offset2 = getSaoPauloWallClockAsUtcMs(new Date(candidate)) - candidate
  return new Date(targetUtcMs - offset2)
}

// Calcula início/fim (em UTC ISO) e rótulo para Dia, Semana ou Mês no fuso America/Sao_Paulo
export function getPeriodRangeSaoPaulo(granularity, offset = 0) {
  const { year, month, day } = getSaoPauloDateParts(new Date())

  if (granularity === 'day') {
    const startRef = new Date(Date.UTC(year, month - 1, day + offset))
    const endRef = new Date(Date.UTC(year, month - 1, day + offset + 1))

    const inicio = saoPauloMidnightToUtc(
      startRef.getUTCFullYear(),
      startRef.getUTCMonth() + 1,
      startRef.getUTCDate()
    )
    const fim = saoPauloMidnightToUtc(
      endRef.getUTCFullYear(),
      endRef.getUTCMonth() + 1,
      endRef.getUTCDate()
    )

    const dataFormatada = inicio.toLocaleDateString('pt-BR', {
      timeZone: TZ_SAO_PAULO,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })

    let label = inicio.toLocaleDateString('pt-BR', {
      timeZone: TZ_SAO_PAULO,
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })

    if (offset === 0) label = `Hoje (${dataFormatada})`
    else if (offset === -1) label = `Ontem (${dataFormatada})`

    return { inicioIso: inicio.toISOString(), fimIso: fim.toISOString(), label }
  }

  if (granularity === 'week') {
    const baseUtc = new Date(Date.UTC(year, month - 1, day))
    const weekday = baseUtc.getUTCDay() // 0 = Domingo .. 6 = Sábado
    const startRef = new Date(
      Date.UTC(year, month - 1, day - weekday + offset * 7)
    )
    const endRef = new Date(
      Date.UTC(
        startRef.getUTCFullYear(),
        startRef.getUTCMonth(),
        startRef.getUTCDate() + 7
      )
    )
    const lastDayRef = new Date(
      Date.UTC(
        startRef.getUTCFullYear(),
        startRef.getUTCMonth(),
        startRef.getUTCDate() + 6
      )
    )

    const inicio = saoPauloMidnightToUtc(
      startRef.getUTCFullYear(),
      startRef.getUTCMonth() + 1,
      startRef.getUTCDate()
    )
    const fim = saoPauloMidnightToUtc(
      endRef.getUTCFullYear(),
      endRef.getUTCMonth() + 1,
      endRef.getUTCDate()
    )
    const ultimoDia = saoPauloMidnightToUtc(
      lastDayRef.getUTCFullYear(),
      lastDayRef.getUTCMonth() + 1,
      lastDayRef.getUTCDate()
    )

    const inicioStr = inicio.toLocaleDateString('pt-BR', {
      timeZone: TZ_SAO_PAULO,
      day: '2-digit',
      month: '2-digit',
    })
    const fimStr = ultimoDia.toLocaleDateString('pt-BR', {
      timeZone: TZ_SAO_PAULO,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })

    const label =
      offset === 0
        ? `Esta semana (${inicioStr} – ${fimStr})`
        : `${inicioStr} – ${fimStr}`

    return { inicioIso: inicio.toISOString(), fimIso: fim.toISOString(), label }
  }

  // Padrão: 'month'
  const startRef = new Date(Date.UTC(year, month - 1 + offset, 1))
  const endRef = new Date(
    Date.UTC(startRef.getUTCFullYear(), startRef.getUTCMonth() + 1, 1)
  )

  const inicio = saoPauloMidnightToUtc(
    startRef.getUTCFullYear(),
    startRef.getUTCMonth() + 1,
    1
  )
  const fim = saoPauloMidnightToUtc(
    endRef.getUTCFullYear(),
    endRef.getUTCMonth() + 1,
    1
  )

  const label = inicio.toLocaleDateString('pt-BR', {
    timeZone: TZ_SAO_PAULO,
    month: 'long',
    year: 'numeric',
  })

  return { inicioIso: inicio.toISOString(), fimIso: fim.toISOString(), label }
}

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

// Busca métricas para um intervalo [inicioIso, fimIso)
export async function getPeriodMetrics(inicioIso, fimIso) {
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
    .gte('created_at', inicioIso)
    .lt('created_at', fimIso)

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

// Busca métricas de um mês específico (mantido para compatibilidade)
export async function getMonthlyMetrics(ano, mes) {
  const inicio = saoPauloMidnightToUtc(ano, mes, 1)
  const fimRef = new Date(Date.UTC(ano, mes, 1))
  const fim = saoPauloMidnightToUtc(
    fimRef.getUTCFullYear(),
    fimRef.getUTCMonth() + 1,
    1
  )

  return getPeriodMetrics(inicio.toISOString(), fim.toISOString())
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
