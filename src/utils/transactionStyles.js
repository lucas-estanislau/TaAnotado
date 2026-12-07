export function getTransactionGroupStyles(index) {
  const alternado = index % 2 !== 0

  return {
    grupo: alternado
      ? 'bg-[#f5efff] border-violet-300'
      : 'bg-white border-violet-200',

    colunaData: alternado
      ? 'bg-violet-600 border-violet-300'
      : 'bg-violet-100 border-violet-200',

    dia: alternado
      ? 'text-white'
      : 'text-violet-700',

    mes: alternado
      ? 'text-violet-100'
      : 'text-violet-700',

    movimentacao: alternado
      ? 'bg-[#f5efff]'
      : 'bg-white',

    vencimento: alternado
      ? 'bg-[#ede5fc]'
      : 'bg-[#f8f5ff]',

    divisoria: 'divide-violet-200',

    hover: alternado
      ? 'hover:bg-violet-100'
      : 'hover:bg-violet-50',
  }
}