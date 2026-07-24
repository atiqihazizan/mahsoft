const express = require('express');
const path = require('path');
const { body, param } = require('express-validator');
const router = express.Router();
const prisma = require('../utils/prisma');
const { success, error, notFound, badRequest } = require('../utils/response');
const { handleValidationErrors } = require('../middleware/validation');
const { generateInvoiceNumber, generateReceiptNumber } = require('../utils/numberGenerator');

// Helper untuk extract rows dari items (sama ada array atau { template, rows })
const getItemRows = (items) => {
  if (Array.isArray(items)) return items
  if (items && typeof items === 'object' && Array.isArray(items.rows)) return items.rows
  return []
}

// Validation rules
const createInvoiceValidation = [
  body('companyId').notEmpty().withMessage('ID syarikat diperlukan'),
  body('userId').notEmpty().withMessage('ID pengguna diperlukan'),
  body('customerId').notEmpty().withMessage('ID pelanggan diperlukan'),
  body('invoiceNumber').optional().isString().trim().notEmpty().withMessage('Nombor invois tidak boleh kosong'),
  body('date').isISO8601().withMessage('Format tarikh tidak sah'),
  body('dueDate').isISO8601().withMessage('Format tarikh tempoh tidak sah'),
  body('subject').optional().isString().withMessage('Subjek mestilah teks'),
  body('taxRate').optional().isNumeric().withMessage('Tax rate mestilah nombor'),
  body('items').custom((value) => {
    if (Array.isArray(value)) {
      if (value.length < 1) throw new Error('Butiran invois diperlukan')
      return true
    }
    if (value && typeof value === 'object' && value.template && Array.isArray(value.rows)) {
      if (value.rows.length < 1) throw new Error('Butiran invois diperlukan')
      return true
    }
    throw new Error('Format butiran tidak sah')
  }),
  handleValidationErrors
];

const updateInvoiceValidation = [
  param('id').isString().withMessage('ID tidak sah'),
  body('companyId').optional().notEmpty().withMessage('ID syarikat tidak boleh kosong'),
  body('userId').optional().notEmpty().withMessage('ID pengguna tidak boleh kosong'),
  body('customerId').optional().notEmpty().withMessage('ID pelanggan tidak boleh kosong'),
  body('invoiceNumber').optional().isString().trim().notEmpty().withMessage('Nombor invois tidak boleh kosong'),
  body('date').optional().isISO8601().withMessage('Format tarikh tidak sah'),
  body('dueDate').optional().isISO8601().withMessage('Format tarikh tempoh tidak sah'),
  body('subject').optional().isString().withMessage('Subjek mestilah teks'),
  body('status').optional().isIn(['DRAFT', 'SENT', 'PAID', 'OVERDUE', 'CANCELLED']).withMessage('Status tidak sah'),
  body('taxRate').optional().isNumeric().withMessage('Tax rate mestilah nombor'),
  body('items').optional().custom((value) => {
    if (Array.isArray(value)) {
      if (value.length < 1) throw new Error('Butiran invois diperlukan')
      return true
    }
    if (value && typeof value === 'object' && value.template && Array.isArray(value.rows)) {
      if (value.rows.length < 1) throw new Error('Butiran invois diperlukan')
      return true
    }
    throw new Error('Format butiran tidak sah')
  }),
  handleValidationErrors
];

// Helper function to generate invoice number is imported from utils/numberGenerator

// Helper function to calculate totals
const calculateTotals = (items, taxRate = 0.06, discountPercent = 0, discountAmount = 0) => {
  const subtotal = items.reduce((sum, item) => {
    const qty = parseFloat(item.quantity) || 0;
    const price = parseFloat(item.unitPrice) || 0;
    if (qty === 1 && price === 0 && parseFloat(item.amount) > 0) return sum + parseFloat(item.amount);
    return sum + (qty * price);
  }, 0);
  const taxAmount = subtotal * taxRate;
  const discPct = parseFloat(discountPercent) || 0;
  const discAmt = parseFloat(discountAmount) || 0;
  const calculatedDiscount = discPct > 0 ? subtotal * discPct / 100 : discAmt;
  const total = subtotal - calculatedDiscount + taxAmount;
  
  return {
    subtotal: subtotal.toFixed(2),
    taxAmount: taxAmount.toFixed(2),
    total: total.toFixed(2)
  };
};

// GET /api/v1/invoices - Dapatkan semua invois
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 10, search, status, companyId, customerId } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const where = {};
    
    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search, mode: 'insensitive' } },
        { notes: { contains: search, mode: 'insensitive' } }
      ];
    }
    
    if (status) where.status = status;
    if (companyId) where.companyId = companyId;
    if (customerId) where.customerId = customerId;

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        skip,
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
        include: {
          company: { select: { id: true, name: true } },
          user: { select: { id: true, name: true } },
          customer: { select: { id: true, name: true } },
          quote: { select: { id: true, quoteNumber: true } },
          _count: {
            select: {
              payments: true,
              receipts: true
            }
          }
        }
      }),
      prisma.invoice.count({ where })
    ]);

    const totalPages = Math.ceil(total / parseInt(limit));

    success(res, {
      invoices,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalItems: total,
        itemsPerPage: parseInt(limit)
      }
    }, 'Senarai invois berjaya diambil');
  } catch (err) {
    console.error('Error fetching invoices:', err);
    error(res, 'Ralat mengambil senarai invois');
  }
});

// GET /api/v1/invoices/:id - Dapatkan invois mengikut ID
router.get('/:id', [
  param('id').isString().withMessage('ID tidak sah'),
  handleValidationErrors
], async (req, res) => {
  try {
    const { id } = req.params;
    
    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        company: true,
        user: { select: { id: true, name: true, email: true } },
        customer: true,
        quote: { select: { id: true, quoteNumber: true } },
        // payments: {
        //   orderBy: { createdAt: 'desc' }
        // },
        // debtors: {
        //   orderBy: { createdAt: 'desc' }
        // }
      }
    });

    if (!invoice) {
      return notFound(res, 'Invois tidak ditemui');
    }

    success(res, invoice, 'Invois berjaya diambil');
  } catch (err) {
    console.error('Error fetching invoice:', err);
    error(res, 'Ralat mengambil invois');
  }
});

// POST /api/v1/invoices - Cipta invois baru
router.post('/', createInvoiceValidation, async (req, res) => {
  try {
    const { companyId, userId, customerId, invoiceNumber: customInvoiceNumber, date, dueDate, subject, items, notes, quoteId, taxRate, discountPercent, discountAmount, discountLabel } = req.body;

    // Verify related records exist
    const [company, user, customer] = await Promise.all([
      prisma.company.findUnique({ where: { id: companyId } }),
      prisma.user.findUnique({ where: { id: userId } }),
      prisma.customer.findUnique({ where: { id: customerId } })
    ]);

    if (!company) return badRequest(res, 'Syarikat tidak ditemui');
    if (!user) return badRequest(res, 'Pengguna tidak ditemui');
    if (!customer) return badRequest(res, 'Pelanggan tidak ditemui');

    // Verify quote if provided
    if (quoteId) {
      const quote = await prisma.quote.findUnique({ where: { id: quoteId } });
      if (!quote) return badRequest(res, 'Sebut harga tidak ditemui');
    }

    // Guna nombor custom jika diberi, jika tidak generate ikut sequence syarikat
    let invoiceNumber;
    if (customInvoiceNumber) {
      const existing = await prisma.invoice.findUnique({ where: { invoiceNumber: customInvoiceNumber } });
      if (existing) return badRequest(res, 'Nombor invois ini sudah digunakan');
      invoiceNumber = customInvoiceNumber;
    } else {
      invoiceNumber = await generateInvoiceNumber(companyId);
    }

    // Calculate totals - taxRate dari frontend dalam peratus (contoh 6), normalize ke decimal
    const normalizedTaxRate = (taxRate !== undefined && taxRate !== null) ? (parseFloat(taxRate) / 100) : 0.06;
    const discPct = parseFloat(discountPercent || 0);
    const discAmt = parseFloat(discountAmount || 0);
    const rows = getItemRows(items);
    const { subtotal, taxAmount, total } = calculateTotals(rows, normalizedTaxRate, discPct, discAmt);

    // Prepare items data with calculated amounts
    const itemsWithAmounts = rows.map(item => {
      const qty = parseFloat(item.quantity);
      const price = parseFloat(item.unitPrice);
      const computedAmount = qty * price;
      const amount = (qty === 1 && price === 0 && parseFloat(item.amount) > 0) ? parseFloat(item.amount) : computedAmount;
      return {
      description: item.description,
      quantity: qty,
      unitPrice: price,
      amount,
      // Simpan DescriptionField properties jika dibekalkan
      ...(item.variant && { variant: item.variant }),
      ...(item.listType && { listType: item.listType }),
      ...(item.spacing && { spacing: item.spacing }),
      ...(item.unit && { unit: item.unit }),
      ...(item.scope !== undefined && { scope: item.scope }),
      ...(item.period !== undefined && { period: item.period })
    }});
    const dbItems = Array.isArray(items) ? itemsWithAmounts : { template: items.template, rows: itemsWithAmounts };

    // Create invoice with items
    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber,
        date: new Date(date),
        dueDate: new Date(dueDate),
        subject,
        subtotal: parseFloat(subtotal),
        discountPercent: discPct,
        discountAmount: discPct > 0 ? parseFloat(subtotal) * discPct / 100 : discAmt,
        discountLabel: discountLabel || '',
        taxAmount: parseFloat(taxAmount),
        total: parseFloat(total),
        notes,
        items: dbItems,
        companyId,
        userId,
        customerId,
        ...(quoteId && { quoteId })
      },
      include: {
        company: { select: { id: true, name: true } },
        user: { select: { id: true, name: true } },
        customer: { select: { id: true, name: true } },
        quote: { select: { id: true, quoteNumber: true } }
      }
    });

    success(res, invoice, 'Invois berjaya dicipta', 201);
  } catch (err) {
    console.error('Error creating invoice:', err);
    error(res, 'Ralat mencipta invois');
  }
});

// PUT /api/v1/invoices/:id - Kemaskini invois
router.put('/:id', updateInvoiceValidation, async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Check if invoice exists
    const existingInvoice = await prisma.invoice.findUnique({
      where: { id }
    });

    if (!existingInvoice) {
      return notFound(res, 'Invois tidak ditemui');
    }

    // Don't allow updates if invoice is paid
    if (existingInvoice.status === 'PAID' && updateData.status !== 'PAID') {
      return badRequest(res, 'Invois yang telah dibayar tidak boleh dikemaskini');
    }

    // Verify related records if provided
    if (updateData.companyId) {
      const company = await prisma.company.findUnique({ where: { id: updateData.companyId } });
      if (!company) return badRequest(res, 'Syarikat tidak ditemui');
    }

    if (updateData.userId) {
      const user = await prisma.user.findUnique({ where: { id: updateData.userId } });
      if (!user) return badRequest(res, 'Pengguna tidak ditemui');
    }

    if (updateData.customerId) {
      const customer = await prisma.customer.findUnique({ where: { id: updateData.customerId } });
      if (!customer) return badRequest(res, 'Pelanggan tidak ditemui');
    }

    // Semak keunikan nombor invois jika ditukar
    if (updateData.invoiceNumber && updateData.invoiceNumber !== existingInvoice.invoiceNumber) {
      const clash = await prisma.invoice.findUnique({ where: { invoiceNumber: updateData.invoiceNumber } });
      if (clash) return badRequest(res, 'Nombor invois ini sudah digunakan');
    }

    // Prepare update data
    const invoiceUpdateData = {
      ...(updateData.invoiceNumber && { invoiceNumber: updateData.invoiceNumber }),
      ...(updateData.date && { date: new Date(updateData.date) }),
      ...(updateData.dueDate && { dueDate: new Date(updateData.dueDate) }),
      ...(updateData.subject !== undefined && { subject: updateData.subject }),
      ...(updateData.status && { status: updateData.status }),
      ...(updateData.notes !== undefined && { notes: updateData.notes }),
      ...(updateData.companyId && { companyId: updateData.companyId }),
      ...(updateData.userId && { userId: updateData.userId }),
      ...(updateData.customerId && { customerId: updateData.customerId })
    };

    // Handle items update if provided
    const incomingRows = updateData.items ? getItemRows(updateData.items) : null;
    if (incomingRows && incomingRows.length > 0) {
      // Calculate totals from new items dengan taxRate jika dibekalkan
      const normalizedTaxRate = (updateData.taxRate !== undefined && updateData.taxRate !== null)
        ? (parseFloat(updateData.taxRate) / 100)
        : 0.06;
      const discPct = parseFloat(updateData.discountPercent || 0);
      const discAmt = parseFloat(updateData.discountAmount || 0);
      const { subtotal, taxAmount, total } = calculateTotals(incomingRows, normalizedTaxRate, discPct, discAmt);
      invoiceUpdateData.subtotal = parseFloat(subtotal);
      invoiceUpdateData.discountPercent = discPct;
      invoiceUpdateData.discountAmount = discPct > 0 ? parseFloat(subtotal) * discPct / 100 : discAmt;
      if (updateData.discountLabel !== undefined) invoiceUpdateData.discountLabel = updateData.discountLabel;
      invoiceUpdateData.taxAmount = parseFloat(taxAmount);
      invoiceUpdateData.total = parseFloat(total);

      // Prepare items data with calculated amounts
      const itemsWithAmounts = incomingRows.map(item => {
        const qty = parseFloat(item.quantity);
        const price = parseFloat(item.unitPrice);
        const computedAmount = qty * price;
        const amount = (qty === 1 && price === 0 && parseFloat(item.amount) > 0) ? parseFloat(item.amount) : computedAmount;
        return {
        description: item.description,
        quantity: qty,
        unitPrice: price,
        amount,
        ...(item.variant && { variant: item.variant }),
        ...(item.listType && { listType: item.listType }),
        ...(item.spacing && { spacing: item.spacing }),
        ...(item.unit && { unit: item.unit }),
        ...(item.scope !== undefined && { scope: item.scope }),
        ...(item.period !== undefined && { period: item.period })
      }});

      invoiceUpdateData.items = Array.isArray(updateData.items) ? itemsWithAmounts : { template: updateData.items.template, rows: itemsWithAmounts };
    }

    // Handle discount update when items are not provided
    if (!incomingRows && (updateData.discountPercent !== undefined || updateData.discountAmount !== undefined)) {
      const sub = existingInvoice.subtotal;
      const tax = existingInvoice.taxAmount;
      const discPct = parseFloat(updateData.discountPercent ?? existingInvoice.discountPercent ?? 0);
      const discAmt = parseFloat(updateData.discountAmount ?? existingInvoice.discountAmount ?? 0);
      const calculatedDiscount = discPct > 0 ? sub * discPct / 100 : discAmt;
      invoiceUpdateData.discountPercent = discPct;
      invoiceUpdateData.discountAmount = parseFloat(calculatedDiscount.toFixed(2));
      if (updateData.discountLabel !== undefined) invoiceUpdateData.discountLabel = updateData.discountLabel;
      invoiceUpdateData.total = parseFloat((sub - calculatedDiscount + tax).toFixed(2));
    }

    // Update invoice
    const invoice = await prisma.invoice.update({
      where: { id },
      data: invoiceUpdateData,
      include: {
        company: { select: { id: true, name: true } },
        user: { select: { id: true, name: true } },
        customer: { select: { id: true, name: true } },
        quote: { select: { id: true, quoteNumber: true } }
      }
    });

    return success(res, invoice, 'Invois berjaya dikemaskini');
  } catch (err) {
    console.error('Error updating invoice:', err);
    error(res, 'Ralat mengemaskini invois');
  }
});

// POST /api/v1/invoices/:id/mark-paid - Tandakan invois sebagai dibayar
router.post('/:id/mark-paid', [
  param('id').isString().withMessage('ID tidak sah'),
  body('paidAmount').isNumeric().withMessage('Jumlah bayaran mestilah nombor'),
  body('paidDate').optional().isISO8601().withMessage('Tarikh tidak sah'),
  body('paymentRef').optional().isString(),
  handleValidationErrors
], async (req, res) => {
  try {
    const { id } = req.params;
    const { paidAmount, paidDate, paymentRef } = req.body;

    const invoice = await prisma.invoice.findUnique({
      where: { id }
    });

    if (!invoice) {
      return notFound(res, 'Invois tidak ditemui');
    }

    const updatedInvoice = await prisma.invoice.update({
      where: { id },
      data: {
        paidAmount: parseFloat(paidAmount),
        paidDate: paidDate ? new Date(paidDate) : new Date(),
        paymentRef: paymentRef || null,
        status: parseFloat(paidAmount) >= parseFloat(invoice.total) ? 'PAID' : 'SENT'
      },
      include: {
        company: { select: { id: true, name: true } },
        user: { select: { id: true, name: true } },
        customer: { select: { id: true, name: true } }
      }
    });

    success(res, updatedInvoice, 'Status pembayaran invois berjaya dikemaskini');
  } catch (err) {
    console.error('Error marking invoice as paid:', err);
    error(res, 'Ralat mengemaskini status pembayaran invois');
  }
});

// POST /api/v1/invoices/:id/issue-receipt - Sediakan data untuk issue resit
router.post('/:id/issue-receipt', [
  param('id').isString().withMessage('ID tidak sah'),
  handleValidationErrors
], async (req, res) => {
  try {
    const { id } = req.params

    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        company: true,
        customer: true,
        user: true
      }
    })

    if (!invoice) return notFound(res, 'Invois tidak ditemui')
    if (invoice.status !== 'PAID') return badRequest(res, 'Hanya invois yang telah dibayar boleh diissue resit')

    const existingReceipt = await prisma.receipt.findFirst({ where: { invoiceId: id } })
    if (existingReceipt) return badRequest(res, 'Resit sudah wujud untuk invois ini')

    const receiptNumber = await generateReceiptNumber(invoice.companyId)

    const items = Array.isArray(invoice.items) ? invoice.items.map(item => ({
      description: typeof item.description === 'string'
        ? item.description.split('\n')[0].trim()
        : item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      amount: item.amount,
      ...(item.unit && { unit: item.unit })
    })) : []

    const receipt = await prisma.receipt.create({
      data: {
        receiptNumber,
        date: new Date(),
        status: 'ISSUED',
        subject: invoice.subject || `Payment for Invoice ${invoice.invoiceNumber}`,
        subtotal: invoice.subtotal,
        taxAmount: invoice.taxAmount,
        discountPercent: invoice.discountPercent,
        discountAmount: invoice.discountAmount,
        discountLabel: invoice.discountLabel || '',
        total: invoice.total,
        notes: null,
        items,
        companyId: invoice.companyId,
        userId: invoice.userId,
        customerId: invoice.customerId,
        invoiceId: invoice.id
      },
      include: {
        company: { select: { id: true, name: true } },
        customer: { select: { id: true, name: true } }
      }
    })

    success(res, { receipt }, 'Resit berjaya diterbitkan', 201)
  } catch (err) {
    console.error('Error issuing receipt:', err)
    error(res, 'Ralat menerbitkan resit')
  }
})

// DELETE /api/v1/invoices/:id - Padam invois
router.delete('/:id', [
  param('id').isString().withMessage('ID tidak sah'),
  handleValidationErrors
], async (req, res) => {
  try {
    const { id } = req.params;

    // Check if invoice exists
    const existingInvoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        payments: true,
        debtors: true,
        deliveryOrders: true,
        receipts: true
      }
    });

    if (!existingInvoice) {
      return notFound(res, 'Invois tidak ditemui');
    }

    // Don't allow deletion if invoice has payments or is marked as paid
    if (existingInvoice.status === 'PAID' || existingInvoice.payments.length > 0) {
      return badRequest(res, 'Invois yang telah dibayar tidak boleh dipadam');
    }

    // Don't allow deletion if there are related debtors
    if (existingInvoice.debtors.length > 0) {
      return badRequest(res, 'Invois yang mempunyai rekod hutang tidak boleh dipadam');
    }

    // Don't allow deletion if invoice has linked delivery orders
    if (existingInvoice.deliveryOrders.length > 0) {
      return badRequest(res, 'Invois tidak boleh dipadam kerana mempunyai Delivery Order yang berkaitan');
    }

    // Don't allow deletion if invoice has linked receipts
    if (existingInvoice.receipts.length > 0) {
      return badRequest(res, 'Invois tidak boleh dipadam kerana mempunyai resit yang berkaitan');
    }

    // Delete invoice (details will be deleted automatically due to cascade)
    await prisma.invoice.delete({
      where: { id }
    });

    success(res, null, 'Invois berjaya dipadam');
  } catch (err) {
    console.error('Error deleting invoice:', err);
    error(res, 'Ralat memadam invois');
  }
});

// POST /api/v1/invoices/:id/convert-to-delivery-order - Tukar invois kepada delivery order
router.post('/:id/convert-to-delivery-order', [
  param('id').isString().withMessage('ID tidak sah'),
  body('deliveryDate').optional().isISO8601().withMessage('Format tarikh penghantaran tidak sah'),
  body('deliveryAddress').optional().isString().withMessage('Alamat penghantaran mestilah teks'),
  body('contactPerson').optional().isString().withMessage('Nama kontak mestilah teks'),
  body('contactPhone').optional().isMobilePhone('any').withMessage('Format telefon kontak tidak sah'),
  handleValidationErrors
], async (req, res) => {
  try {
    const { id } = req.params;
    const { deliveryDate, deliveryAddress, contactPerson, contactPhone } = req.body;

    // Get invoice dengan semua data yang diperlukan
    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        company: { select: { id: true, name: true, deliveryOrderSeq: true, deliveryOrderPrefix: true } },
        user: { select: { id: true, name: true } },
        customer: { select: { id: true, name: true, address: true, phone: true } }
      }
    });

    if (!invoice) {
      return notFound(res, 'Invois tidak ditemui');
    }

    if (invoice.status === 'CANCELLED') {
      return badRequest(res, 'Invois yang dibatalkan tidak boleh ditukar kepada delivery order');
    }

    // Generate delivery order number
    const { generateDeliveryOrderNumber } = require('../utils/numberGenerator');
    const doNumber = await generateDeliveryOrderNumber(invoice.companyId);

    // Convert invoice items to delivery details
    const deliveryDetails = invoice.items?.map(item => ({
      description: item.description,
      quantity: parseFloat(item.quantity),
      unitPrice: parseFloat(item.unitPrice),
      amount: parseFloat(item.quantity) * parseFloat(item.unitPrice),
      deliveredQty: 0 // Belum dihantar
    })) || [];

    // Create delivery order
    const deliveryOrder = await prisma.deliveryOrder.create({
      data: {
        doNumber,
        date: new Date(),
        deliveryDate: new Date(deliveryDate || Date.now() + 7 * 24 * 60 * 60 * 1000), // Default 7 hari
        subtotal: invoice.subtotal,
        discountPercent: invoice.discountPercent,
        discountAmount: invoice.discountAmount,
        discountLabel: invoice.discountLabel,
        taxAmount: invoice.taxAmount,
        total: invoice.total,
        deliveryAddress: deliveryAddress || invoice.customer.address,
        contactPerson: contactPerson || invoice.customer.name,
        contactPhone: contactPhone || invoice.customer.phone,
        notes: `Created from Invoice ${invoice.invoiceNumber}`,
        companyId: invoice.companyId,
        userId: invoice.userId,
        customerId: invoice.customerId,
        invoiceId: invoice.id,
        details: {
          create: deliveryDetails
        }
      },
      include: {
        company: { select: { id: true, name: true } },
        user: { select: { id: true, name: true } },
        customer: { select: { id: true, name: true } },
        invoice: { select: { id: true, invoiceNumber: true } },
        details: true
      }
    });

    success(res, deliveryOrder, 'Delivery order berjaya dicipta dari invois', 201);
  } catch (err) {
    console.error('Error converting invoice to delivery order:', err);
    error(res, 'Ralat menukar invois kepada delivery order');
  }
});

// POST /api/v1/invoices/:id/pdf - Generate PDF untuk invoice
router.post('/:id/pdf', [
  param('id').isString().withMessage('ID tidak sah'),
  handleValidationErrors
], async (req, res) => {
  try {
    const { id } = req.params;
    const { generatePdf } = require('../utils/pdfGenerator');
    const pdfPath = await generatePdf('INVOICE', id);
    success(res, { pdfPath }, 'PDF berjaya dijana');
  } catch (err) {
    console.error('Error generating invoice PDF:', err);
    error(res, 'Ralat menjana PDF');
  }
});

// POST /api/v1/invoices/:id/pdf-from-html - Generate PDF dari frontend HTML
router.post('/:id/pdf-from-html', [
  param('id').isString().withMessage('ID tidak sah'),
  handleValidationErrors
], async (req, res) => {
  try {
    const { id } = req.params;
    const { html } = req.body;
    if (!html) return badRequest(res, 'HTML diperlukan');

    const { htmlToPdf } = require('../utils/htmlToPdf');
    const { relativePath } = await htmlToPdf(html, 'INVOICE', id);

    await prisma.invoice.update({
      where: { id },
      data: { pdfPath: relativePath, pdfGeneratedAt: new Date() }
    });

    success(res, { pdfPath: relativePath }, 'PDF berjaya dijana');
  } catch (err) {
    console.error('Error generating invoice PDF from HTML:', err);
    error(res, 'Ralat menjana PDF');
  }
});

// GET /api/v1/invoices/:id/pdf - Serve PDF untuk invoice
router.get('/:id/pdf', [
  param('id').isString().withMessage('ID tidak sah'),
  handleValidationErrors
], async (req, res) => {
  try {
    const { id } = req.params;
    const { generatePdf, needsRegeneration, getPdfPath } = require('../utils/pdfGenerator');

    const needsGen = await needsRegeneration('INVOICE', id);

    if (needsGen) {
      await generatePdf('INVOICE', id);
    }

    const fullPath = getPdfPath('INVOICE', id);
    const invoice = await prisma.invoice.findUnique({ where: { id }, select: { invoiceNumber: true } });
    const filename = invoice?.invoiceNumber ? `INV-${invoice.invoiceNumber}.pdf` : `invoice-${id}.pdf`;
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.sendFile(fullPath);
  } catch (err) {
    console.error('Error serving invoice PDF:', err);
    error(res, 'Ralat mendapatkan PDF');
  }
});

// POST /api/v1/invoices/:id/email - Email PDF invoice
router.post('/:id/email', [
  param('id').isString().withMessage('ID tidak sah'),
  handleValidationErrors
], async (req, res) => {
  try {
    const { id } = req.params;
    const { to } = req.body;

    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: { company: true, customer: true }
    });

    if (!invoice) return notFound(res, 'Invois tidak ditemui');

    const recipient = to || invoice.customer?.email;
    if (!recipient) return badRequest(res, 'Sila masukkan alamat emel penerima');

    const { generatePdf, getPdfPath } = require('../utils/pdfGenerator');
    const pdfPath = getPdfPath('INVOICE', id);
    const { existsSync } = require('fs');
    if (!existsSync(pdfPath)) {
      await generatePdf('INVOICE', id);
    }

    const { sendEmail } = require('../utils/email');
    const pdfBuffer = require('fs').readFileSync(pdfPath);

    await sendEmail({
      to: recipient,
      subject: `Invoice ${invoice.invoiceNumber} from ${invoice.company?.name || ''}`,
      text: `Dear ${invoice.customer?.name || ''},\n\nPlease find attached invoice ${invoice.invoiceNumber}.\n\nThank you.`,
      attachments: [{ filename: `INV-${invoice.invoiceNumber}.pdf`, content: pdfBuffer }]
    });

    success(res, null, 'Emel berjaya dihantar');
  } catch (err) {
    console.error('Error emailing invoice:', err);
    error(res, 'Ralat menghantar emel');
  }
});

// POST /api/v1/invoices/:id/whatsapp - Send PDF invoice via WhatsApp
router.post('/:id/whatsapp', [
  param('id').isString().withMessage('ID tidak sah'),
  handleValidationErrors
], async (req, res) => {
  try {
    const { id } = req.params;
    const { phone } = req.body;

    if (!phone) return badRequest(res, 'Sila masukkan nombor telefon penerima');

    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: { company: true, customer: true }
    });

    if (!invoice) return notFound(res, 'Invois tidak ditemui');

    const { generatePdf, getPdfPath } = require('../utils/pdfGenerator');
    const pdfPath = getPdfPath('INVOICE', id);
    const { existsSync } = require('fs');
    if (!existsSync(pdfPath)) {
      await generatePdf('INVOICE', id);
    }

    const { getStatus, sendPdf, waitForQrCode } = require('../utils/whatsappClient');
    const status = getStatus();
    if (!status.ready) {
      await waitForQrCode();
      const updatedStatus = getStatus();
      if (updatedStatus.ready) {
        await sendPdf(phone, pdfPath, `Invoice ${invoice.invoiceNumber} from ${invoice.company?.name || ''}`);
        return success(res, null, 'PDF berjaya dihantar melalui WhatsApp');
      }
      return success(res, { needsAuth: true, ...updatedStatus }, 'WhatsApp belum sedia. Sila imbas QR code.');
    }

    await sendPdf(phone, pdfPath, `Invoice ${invoice.invoiceNumber} from ${invoice.company?.name || ''}`);

    success(res, null, 'PDF berjaya dihantar melalui WhatsApp');
  } catch (err) {
    console.error('Error sending invoice via WhatsApp:', err);
    error(res, err.message || 'Ralat menghantar melalui WhatsApp');
  }
});

// POST /api/v1/invoices/:id/revise - Cipta revisi baru
router.post('/:id/revise', [
  param('id').isString(),
  handleValidationErrors
], async (req, res) => {
  try {
    const { id } = req.params
    const original = await prisma.invoice.findUnique({
      where: { id },
      include: { company: true }
    })
    if (!original) return notFound(res, 'Invois tidak ditemui')

    const revCount = await prisma.invoice.count({ where: { revisionOf: id } })
    const suffix = `-R${revCount + 1}`
    const newNumber = `${original.invoiceNumber}${suffix}`

    const revised = await prisma.$transaction(async (tx) => {
      await tx.invoice.update({
        where: { id },
        data: { status: 'REVISED' }
      })
      return tx.invoice.create({
        data: {
          invoiceNumber: newNumber,
          date: new Date(),
          dueDate: original.dueDate,
          status: 'DRAFT',
          items: original.items,
          subtotal: original.subtotal,
          discountPercent: original.discountPercent,
          discountAmount: original.discountAmount,
          discountLabel: original.discountLabel,
          taxAmount: original.taxAmount,
          total: original.total,
          notes: original.notes,
          companyId: original.companyId,
          userId: original.userId,
          customerId: original.customerId,
          revisionOf: id
        }
      })
    })
    success(res, revised, 'Revisi berjaya dicipta')
  } catch (err) {
    console.error('Error revising invoice:', err)
    error(res, 'Ralat mencipta revisi')
  }
})

module.exports = router;
