const PDFDocument = require('pdfkit');

const formatCurrency = (amount) => `Rs. ${Number(amount || 0).toLocaleString()}`;

const collectPdfBuffer = (doc) => new Promise((resolve, reject) => {
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
});

const drawInvoiceHeader = (doc, { title, invoiceNumber, vehicleName, generatedAt }) => {
    doc.fontSize(10).fillColor('#111827').text(generatedAt || new Date().toLocaleString(), 50, 40);
    doc.fontSize(10).fillColor('#111827').text(`Invoice ${invoiceNumber || 'N/A'}`, 380, 40, { align: 'right' });

    doc.fontSize(28).fillColor('#F06A00').text('Auto Assist', 50, 60);
    doc.fontSize(16).fillColor('#1F2937').text(title, 50, 96);

    doc.fontSize(12).fillColor('#1F2937').text('INVOICE NUMBER', 380, 60, { align: 'right' });
    doc.fontSize(16).font('Helvetica-Bold').text(invoiceNumber || 'N/A', 380, 82, { align: 'right' });
    doc.font('Helvetica');

    if (vehicleName) {
        doc.roundedRect(55, 120, 130, 30, 8).lineWidth(1).strokeColor('#FDBA74').stroke();
        doc.fontSize(12).fillColor('#F06A00').text(`Vehicle: ${vehicleName}`, 67, 130);
    }
};

const drawPartsTable = (doc, parts, startY = 205) => {
    doc.fontSize(12).font('Helvetica-Bold').fillColor('#F06A00').text('Parts Used', 55, startY);
    const headerY = startY + 28;
    doc.fontSize(10).fillColor('#111827').text('Part', 55, headerY);
    doc.text('Qty', 330, headerY, { width: 40, align: 'center' });
    doc.text('Amount', 450, headerY, { width: 90, align: 'right' });

    let rowY = headerY + 24;
    if (!parts.length) {
        doc.font('Helvetica').fillColor('#6B7280').text('No parts were recorded for this invoice.', 55, rowY);
        return rowY + 30;
    }

    parts.forEach((item) => {
        const name = item.part?.name || item.name || 'Part';
        const qty = Number(item.quantity || 1);
        const price = Number(item.priceAtTime || item.unitPrice || item.part?.price || 0);
        const amount = price * qty;

        doc.moveTo(55, rowY - 8).lineTo(540, rowY - 8).strokeColor('#E5E7EB').stroke();
        doc.font('Helvetica').fillColor('#111827').fontSize(11).text(name, 55, rowY);
        doc.text(String(qty), 330, rowY, { width: 40, align: 'center' });
        doc.text(formatCurrency(amount), 430, rowY, { width: 110, align: 'right' });
        rowY += 32;
    });

    return rowY + 8;
};

const drawSummary = (doc, { laborCost = 0, discountAmount = 0, taxAmount = 0, totalAmount = 0 }, startY) => {
    doc.fontSize(12).font('Helvetica-Bold').fillColor('#F06A00').text('Summary', 55, startY);

    const summaryXLabel = 340;
    const summaryXValue = 470;
    let rowY = startY + 64;

    [
        { label: 'Labor Cost', value: formatCurrency(laborCost), color: '#111827' },
        { label: 'Discount', value: `- ${formatCurrency(discountAmount)}`, color: '#16A34A' },
        { label: 'VAT', value: formatCurrency(taxAmount), color: '#111827' }
    ].forEach((row) => {
        doc.moveTo(summaryXLabel, rowY + 22).lineTo(540, rowY + 22).strokeColor('#E5E7EB').stroke();
        doc.font('Helvetica').fontSize(11).fillColor('#111827').text(row.label, summaryXLabel, rowY);
        doc.font('Helvetica-Bold').fillColor(row.color).text(row.value, summaryXValue, rowY, { width: 70, align: 'right' });
        rowY += 34;
    });

    doc.font('Helvetica-Bold').fontSize(14).fillColor('#F06A00').text('Total', summaryXLabel, rowY + 8);
    doc.fontSize(18).text(formatCurrency(totalAmount), 430, rowY + 5, { width: 110, align: 'right' });

    doc.moveTo(455, rowY + 75).lineTo(540, rowY + 75).strokeColor('#F06A00').stroke();
    doc.fontSize(10).text('Authorized', 470, rowY + 86);
    doc.text('Signature', 470, rowY + 100);

    doc.font('Helvetica').fontSize(11).fillColor('#111827').text(
        'Thank you for choosing Auto Assist. For queries, contact us at support@autoassist.com',
        80,
        rowY + 150,
        { align: 'center', width: 440 }
    );
    doc.fontSize(10).fillColor('#4B5563').text(
        'This is a system-generated invoice.',
        180,
        rowY + 170,
        { align: 'center', width: 240 }
    );
};

const generateServiceInvoicePdf = async (invoice = {}) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const bufferPromise = collectPdfBuffer(doc);

    drawInvoiceHeader(doc, {
        title: 'SERVICE INVOICE',
        invoiceNumber: invoice.invoiceNumber,
        vehicleName: invoice.vehicleName,
        generatedAt: invoice.generatedAt
    });

    const afterTableY = drawPartsTable(doc, Array.isArray(invoice.parts) ? invoice.parts : []);
    drawSummary(doc, {
        laborCost: invoice.laborCost || 0,
        discountAmount: invoice.discountAmount || 0,
        taxAmount: invoice.taxAmount || invoice.tax || 0,
        totalAmount: invoice.totalAmount || 0
    }, Math.max(afterTableY + 12, 315));

    doc.end();
    return bufferPromise;
};

const generatePartsInvoicePdf = async (receipt = {}) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const bufferPromise = collectPdfBuffer(doc);

    drawInvoiceHeader(doc, {
        title: 'PARTS INVOICE',
        invoiceNumber: receipt.invoiceNumber || receipt.reference,
        vehicleName: 'Inventory Purchase',
        generatedAt: receipt.generatedAt
    });

    const afterTableY = drawPartsTable(doc, Array.isArray(receipt.items) ? receipt.items : []);
    drawSummary(doc, {
        laborCost: 0,
        discountAmount: 0,
        taxAmount: 0,
        totalAmount: receipt.totalAmount || 0
    }, Math.max(afterTableY + 12, 315));

    doc.end();
    return bufferPromise;
};

module.exports = {
    generateServiceInvoicePdf,
    generatePartsInvoicePdf
};
