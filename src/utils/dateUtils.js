export function formatarDataGrupo(dateKey) {
  const [dia, mes, ano] = dateKey.split('/').map(Number)
  const data = new Date(ano, mes - 1, dia)

  const hoje = new Date()
  const ontem = new Date()
  ontem.setDate(ontem.getDate() - 1)

  const dataFormatada = data.toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'long',
    ...(ano !== hoje.getFullYear() ? { year: 'numeric' } : {}),
  })

  if (dateKey === hoje.toLocaleDateString('pt-BR')) {
    return `Hoje, ${dataFormatada}`
  }

  if (dateKey === ontem.toLocaleDateString('pt-BR')) {
    return `Ontem, ${dataFormatada}`
  }

  return dataFormatada
}

export function formatarVencimento(valor) {
  if (!valor) return ''

  const [ano, mes, dia] = valor.slice(0, 10).split('-').map(Number)
  const data = new Date(ano, mes - 1, dia)

  return data.toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'long',
    ...(ano !== new Date().getFullYear() ? { year: 'numeric' } : {}),
  })
}

export function agruparPorData(transactions) {
  return transactions.reduce((groups, item) => {
    const dateKey = new Date(item.created_at)
      .toLocaleDateString('pt-BR')

    if (!groups[dateKey]) {
      groups[dateKey] = []
    }

    groups[dateKey].push(item)

    return groups
  }, {})
}

export function formatarDataLateral(dateKey) {
  const [dia, mes, ano] = dateKey.split('/').map(Number)
  const data = new Date(ano, mes - 1, dia)

  return {
    dia: String(dia).padStart(2, '0'),

    mes: data
      .toLocaleDateString('pt-BR', { month: 'short' })
      .replace('.', '')
      .toUpperCase(),

    ano: ano !== new Date().getFullYear()
      ? ano
      : null,
  }
}