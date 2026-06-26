import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { format } from "date-fns";

export const exportToExcel = (data: any[], fileName: string) => {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
  XLSX.writeFile(wb, `${fileName}.xlsx`);
};

export const exportToPDF = (data: any[], columns: string[], title: string, fileName: string) => {
  const doc = new jsPDF();
  doc.text(title, 14, 15);
  
  const tableData = data.map(item => columns.map(col => item[col] || "---"));
  
  autoTable(doc, {
    head: [columns.map(c => c.replace(/_/g, " ").split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" "))],
    body: tableData,
    startY: 20,
  });
  
  doc.save(`${fileName}.pdf`);
};
