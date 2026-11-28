import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export function formatCurrency(amount) {
  const num = Number(amount) || 0;
  return `₹${num.toLocaleString('en-IN')}`;
}

export function formatDate(dateVal) {
  if (!dateVal) return '—';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTime(dateVal) {
  if (!dateVal) return '—';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function exportToExcel(filename, sheetName, rows) {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}

export function exportTableToPDF({ title, subtitle = '', columns, rows, filename }) {
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait' });

  // Branded dark-red header banner
  doc.setFillColor(15, 15, 18);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 30, 'F');
  doc.setFillColor(220, 38, 38);
  doc.rect(0, 28, doc.internal.pageSize.getWidth(), 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('IRONPULSE GYM MANAGEMENT', 14, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(212, 212, 216);
  doc.text(title, 14, 21);

  doc.setFontSize(9);
  doc.text(`Generated: ${new Date().toLocaleString('en-IN')}`, doc.internal.pageSize.getWidth() - 14, 21, {
    align: 'right',
  });

  if (subtitle) {
    doc.setTextColor(63, 63, 70);
    doc.setFontSize(10);
    doc.text(subtitle, 14, 38);
  }

  autoTable(doc, {
    startY: subtitle ? 43 : 36,
    head: [columns],
    body: rows,
    theme: 'grid',
    headStyles: {
      fillColor: [220, 38, 38],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [24, 24, 27],
    },
    alternateRowStyles: {
      fillColor: [244, 244, 245],
    },
  });

  doc.save(`${filename}.pdf`);
}

export function downloadPaymentReceiptPDF(payment) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header
  doc.setFillColor(9, 9, 11);
  doc.rect(0, 0, pageWidth, 42, 'F');
  doc.setFillColor(239, 68, 68);
  doc.rect(0, 40, pageWidth, 2.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('IRONPULSE GYM', 16, 18);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(161, 161, 170);
  doc.text('OFFICIAL PAYMENT RECEIPT', 16, 27);
  doc.text('Strength • Conditioning • Performance', 16, 33);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`Receipt #: ${payment.receiptNumber}`, pageWidth - 16, 20, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Date: ${formatDate(payment.paymentDate)}`, pageWidth - 16, 28, { align: 'right' });

  // Member Details Box
  doc.setDrawColor(228, 228, 231);
  doc.setFillColor(250, 250, 250);
  doc.roundedRect(16, 52, pageWidth - 32, 34, 3, 3, 'FD');

  doc.setTextColor(113, 113, 122);
  doc.setFontSize(8.5);
  doc.text('BILLED TO MEMBER', 22, 61);
  doc.text('MEMBERSHIP PLAN', pageWidth / 2 + 6, 61);

  doc.setTextColor(24, 24, 27);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(payment.memberName || 'Member', 22, 69);
  doc.text(payment.planName || 'Membership', pageWidth / 2 + 6, 69);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(82, 82, 91);
  doc.text(`Member ID: ${payment.memberId}`, 22, 77);
  doc.text(`Payment Method: ${payment.paymentMethod}`, pageWidth / 2 + 6, 77);

  // Payment Breakdown Table
  autoTable(doc, {
    startY: 96,
    head: [['Description', 'Total Fee', 'Amount Paid', 'Remaining Balance', 'Status']],
    body: [
      [
        payment.notes || `${payment.planName || 'Membership'} Fee`,
        `INR ${(Number(payment.totalFee) || 0).toLocaleString('en-IN')}`,
        `INR ${(Number(payment.amount) || 0).toLocaleString('en-IN')}`,
        `INR ${(Number(payment.remainingBalance) || 0).toLocaleString('en-IN')}`,
        payment.paymentStatus,
      ],
    ],
    theme: 'grid',
    headStyles: {
      fillColor: [220, 38, 38],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    styles: {
      fontSize: 10,
      cellPadding: 5,
    },
  });

  const finalY = doc.lastAutoTable.finalY + 18;
  doc.setFontSize(10);
  doc.setTextColor(82, 82, 91);
  doc.text('Thank you for training with IronPulse Gym!', 16, finalY);
  doc.setFontSize(8.5);
  doc.setTextColor(161, 161, 170);
  doc.text('This is a digitally generated receipt and does not require a physical signature.', 16, finalY + 7);

  doc.save(`${payment.receiptNumber}-${payment.memberId}.pdf`);
}
