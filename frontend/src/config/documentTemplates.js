export const DOCUMENT_TEMPLATES = {
  supply_trading: {
    id: 'supply_trading',
    label: 'Supply & Trading',
    description: 'Hardware, perisian, peralatan — harga ikut produk, kuantiti dan unit price',
    columns: [
      { key: 'description', label: 'DESCRIPTION', align: 'left',   width: 'auto', wrap: true,  pdf: true,  input: 'textarea' },
      { key: 'quantity',    label: 'QTY',         align: 'center', width: '1%',   wrap: false, pdf: true,  input: 'number'   },
      { key: 'unitPrice',   label: 'PRICE',        align: 'right',  width: '1%',   wrap: false, pdf: false, input: 'currency' },
      { key: 'amount',      label: 'AMOUNT',       align: 'right',  width: '1%',   wrap: false, bold: true, pdf: true,  input: 'amount',  editable: false },
    ],
    calculateAmount: (item) => (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
    defaultItem: { description: '', quantity: 1, unit: 'unit', unitPrice: 0, amount: 0 },
  },

  professional_services: {
    id: 'professional_services',
    label: 'Professional Services',
    description: 'Installation, latihan, konsultasi — harga ikut servis, unit dan kuantiti',
    columns: [
      { key: 'description', label: 'DESCRIPTION', align: 'left',   width: 'auto', wrap: true,  pdf: true,  input: 'textarea' },
      { key: 'quantity',    label: 'QTY',         align: 'center', width: '1%',   wrap: false, pdf: true,  input: 'number'   },
      { key: 'unitPrice',   label: 'PRICE',        align: 'right',  width: '1%',   wrap: false, pdf: false, input: 'currency' },
      { key: 'amount',      label: 'AMOUNT',       align: 'right',  width: '1%',   wrap: false, bold: true, pdf: true,  input: 'amount',  editable: false },
    ],
    calculateAmount: (item) => (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
    defaultItem: { description: '', quantity: 1, unit: 'visit', unitPrice: 0, amount: 0 },
  },

  managed_services: {
    id: 'managed_services',
    label: 'Managed Services',
    description: 'Hosting, server management, support — langganan bulanan atau tahunan',
    columns: [
      { key: 'description', label: 'DESCRIPTION', align: 'left',   width: 'auto', wrap: true,  pdf: true,  input: 'textarea' },
      { key: 'period',      label: 'PERIOD',      align: 'center', width: '1%',   wrap: false, pdf: true,  input: 'select',  options: ['monthly', 'yearly'] },
      { key: 'quantity',    label: 'QTY',         align: 'center', width: '1%',   wrap: false, pdf: true,  input: 'number'   },
      { key: 'unitPrice',   label: 'PRICE',        align: 'right',  width: '1%',   wrap: false, pdf: false, input: 'currency' },
      { key: 'amount',      label: 'AMOUNT',       align: 'right',  width: '1%',   wrap: false, bold: true, pdf: true,  input: 'amount',  editable: false },
    ],
    calculateAmount: (item) => (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
    defaultItem: { description: '', period: 'monthly', quantity: 12, unitPrice: 0, amount: 0 },
  },

  software_dev: {
    id: 'software_dev',
    label: 'Software Development',
    description: 'Pembangunan sistem/web/app — harga ikut modul dan skop kerja',
    columns: [
      { key: 'description', label: 'MODULE',      align: 'left',  width: '25%',  wrap: true,  bold: true, pdf: true, input: 'textarea' },
      { key: 'scope',       label: 'DESCRIPTION', align: 'left',  width: 'auto', wrap: true,              pdf: true, input: 'textarea' },
      { key: 'amount',      label: 'AMOUNT',      align: 'right', width: '1%',   wrap: false, bold: true, pdf: true, input: 'amount',  editable: true },
    ],
    calculateAmount: (item) => Number(item.amount) || 0,
    defaultItem: { description: '', scope: '', quantity: 1, unitPrice: 0, amount: 0 },
    fields: {
      subject: { pdf: false },
    },
  },
}

export const DEFAULT_TEMPLATE = 'supply_trading'

export const detectTemplate = (items) => {
  if (!Array.isArray(items) || !items.length) return DEFAULT_TEMPLATE
  const first = items[0]
  if ('scope' in first) return 'software_dev'
  if ('period' in first) return 'managed_services'
  return DEFAULT_TEMPLATE
}
