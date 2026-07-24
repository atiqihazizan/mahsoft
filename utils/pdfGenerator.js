const path = require('path')
const fs = require('fs')
const prisma = require('./prisma')

const STORAGE_DIR = path.join(__dirname, '..', 'storage', 'app', 'public')

const DOC_CONFIG = {
  INVOICE: { model: 'invoice', dir: 'invoices' },
  QUOTATION: { model: 'quote', dir: 'quotes' },
  RECEIPT: { model: 'receipt', dir: 'receipts' }
}

const getDocConfig = (docType) => {
  const config = DOC_CONFIG[docType]
  if (!config) throw new Error(`Unsupported document type: ${docType}`)
  return config
}

const getDocDir = (docType) => {
  return path.join(STORAGE_DIR, getDocConfig(docType).dir)
}

const getPdfPath = (docType, id) => {
  return path.join(getDocDir(docType), `${id}.pdf`)
}

const getPdfRelativePath = (docType, id) => {
  return `/storage/${getDocConfig(docType).dir}/${id}.pdf`
}

const needsRegeneration = async (docType, id) => {
  const { model } = getDocConfig(docType)
  const doc = await prisma[model].findUnique({
    where: { id },
    select: { updatedAt: true, pdfGeneratedAt: true, pdfPath: true }
  })
  if (!doc) return true
  if (!doc.pdfPath || !doc.pdfGeneratedAt) return true

  const fullPath = path.join(STORAGE_DIR, doc.pdfPath.replace('/storage/', ''))
  if (!fs.existsSync(fullPath)) return true

  return new Date(doc.updatedAt) > new Date(doc.pdfGeneratedAt)
}

module.exports = { needsRegeneration, getPdfRelativePath, getPdfPath }
