export const DOCUMENT_TEMPLATES = {
  supply_trading: {
    id: 'supply_trading',
    label: 'Supply & Trading',
    description: 'Hardware, perisian, peralatan — harga ikut produk, kuantiti dan unit price',
    columns: [
      { key: 'description', label: 'DESCRIPTION', align: 'left', width: 'auto' },
      { key: 'quantity', label: 'QTY', align: 'center', width: '1%' },
      { key: 'unitPrice', label: 'PRICE', align: 'right', width: '1%' },
      { key: 'amount', label: 'AMOUNT', align: 'right', width: '1%' },
    ],
    calculateAmount: (item) => (item.quantity || 0) * (item.unitPrice || 0),
    defaultItem: { description: '', quantity: 1, unit: 'unit', unitPrice: 0, amount: 0 },
  },

  professional_services: {
    id: 'professional_services',
    label: 'Professional Services',
    description: 'Installation, latihan, konsultasi — harga ikut servis, unit dan kuantiti',
    columns: [
      { key: 'description', label: 'DESCRIPTION', align: 'left', width: 'auto' },
      { key: 'quantity', label: 'QTY', align: 'center', width: '1%' },
      { key: 'unitPrice', label: 'PRICE', align: 'right', width: '1%' },
      { key: 'amount', label: 'AMOUNT', align: 'right', width: '1%' },
    ],
    calculateAmount: (item) => (item.quantity || 0) * (item.unitPrice || 0),
    defaultItem: { description: '', quantity: 1, unit: 'visit', unitPrice: 0, amount: 0 },
  },

  managed_services: {
    id: 'managed_services',
    label: 'Managed Services',
    description: 'Hosting, server management, support — langganan bulanan atau tahunan',
    columns: [
      { key: 'description', label: 'DESCRIPTION', align: 'left', width: 'auto' },
      { key: 'period', label: 'PERIOD', align: 'center', width: '1%' },
      { key: 'quantity', label: 'QTY', align: 'center', width: '1%' },
      { key: 'unitPrice', label: 'PRICE', align: 'right', width: '1%' },
      { key: 'amount', label: 'AMOUNT', align: 'right', width: '1%' },
    ],
    calculateAmount: (item) => (item.quantity || 0) * (item.unitPrice || 0),
    defaultItem: { description: '', period: 'monthly', quantity: 12, unitPrice: 0, amount: 0 },
  },

  software_dev: {
    id: 'software_dev',
    label: 'Software Development',
    description: 'Pembangunan sistem/web/app — harga ikut modul dan skop kerja',
    columns: [
      { key: 'module', label: 'MODULE', align: 'left', width: '35%' },
      { key: 'scope', label: 'DESCRIPTION', align: 'left', width: 'auto' },
      { key: 'amount', label: 'AMOUNT', align: 'right', width: '1%' },
    ],
    calculateAmount: (item) => item.amount || 0,
    defaultItem: { description: '', scope: '', quantity: 1, unitPrice: 0, amount: 0 },
  },
}

export const PDF_COLUMNS = ['description', 'quantity', 'amount', 'period', 'module', 'scope']

export const DEFAULT_TEMPLATE = 'supply_trading'
