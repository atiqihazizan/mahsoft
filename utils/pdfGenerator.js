const path = require('path')
const fs = require('fs')
const { exec } = require('child_process')
const { promisify } = require('util')
const os = require('os')
const prisma = require('./prisma')
// const { generateHTML, generateReceiptHTML } = require('./pdfTemplate')

const execAsync = promisify(exec)

const STORAGE_DIR = path.join(__dirname, '..', 'storage', 'app', 'public')
const LOGO_PATH = path.join(__dirname, '..', 'public', 'logo', 'logo.png')

const WKHTMLTOPDF = (() => {
  const candidates = [
    'wkhtmltopdf',
    '/usr/local/bin/wkhtmltopdf',
    path.join(os.homedir(), '.local', 'bin', 'wkhtmltopdf'),
    '/usr/bin/wkhtmltopdf'
  ]
  for (const c of candidates) {
    try {
      if (fs.existsSync(c) || c === 'wkhtmltopdf') return c
    } catch (e) {}
  }
  return 'wkhtmltopdf'
})()

// Konfigurasi setiap jenis dokumen: model Prisma, folder storage & saiz kertas wkhtmltopdf
const DOC_CONFIG = {
  INVOICE: { model: 'invoice', dir: 'invoices', pageSize: 'A4' },
  QUOTATION: { model: 'quote', dir: 'quotes', pageSize: 'A4' },
  RECEIPT: { model: 'receipt', dir: 'receipts', pageSize: 'A4' }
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

// const getPdfRelativePath = (docType, id) => {
//   return `/storage/${getDocConfig(docType).dir}/${id}.pdf`
// }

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

// const loadLogoData = () => {
//   try {
//     if (fs.existsSync(LOGO_PATH)) {
//       const ext = path.extname(LOGO_PATH).slice(1)
//       const base64 = fs.readFileSync(LOGO_PATH).toString('base64')
//       return `data:image/${ext};base64,${base64}`
//     }
//   } catch (e) {}
//   return ''
// }

// const generatePdf = async (docType, id) => {
//   const { model, pageSize } = getDocConfig(docType)
//   const include = docType === 'RECEIPT'
//     ? { company: true, customer: true, payments: { orderBy: { createdAt: 'desc' } } }
//     : { company: true, customer: true }
//   let doc = await prisma[model].findUnique({ where: { id }, include })
//   if (!doc) throw new Error(`${docType} not found`)
//   const pdfDir = getDocDir(docType)
//   if (!fs.existsSync(pdfDir)) fs.mkdirSync(pdfDir, { recursive: true })
//   const pdfPath = getPdfPath(docType, id)
//   // ... wkhtmltopdf execution removed (replaced by htmlToPdf)
// }

module.exports = { needsRegeneration, getPdfPath }
