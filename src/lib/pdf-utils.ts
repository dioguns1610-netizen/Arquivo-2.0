import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export const generateWithdrawalTerm = (movimentacao: any) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("PREFEITURA MUNICIPAL", pageWidth / 2, 20, { align: "center" });
  doc.setFontSize(12);
  doc.text("TERMO DE RETIRADA DE PROCESSO", pageWidth / 2, 28, { align: "center" });
  doc.setLineWidth(0.5);
  doc.line(20, 35, pageWidth - 20, 35);

  // Content
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  
  const data = [
    ["Protocolo:", `${movimentacao.processos?.numero_processo}/${movimentacao.processos?.ano}`],
    ["Assunto:", movimentacao.processos?.assunto || "---"],
    ["Secretaria Solicitante:", movimentacao.secretaria_solicitante],
    ["Servidor que Retirou:", movimentacao.servidor_retirou],
    ["Data da Retirada:", format(new Date(movimentacao.data_retirada), "dd/MM/yyyy 'às' HH:mm")],
    ["Prazo para Devolução:", format(new Date(movimentacao.data_prevista_devolucao), "dd/MM/yyyy")],
    ["Observações:", movimentacao.observacao || "Nenhuma"]
  ];

  autoTable(doc, {
    startY: 45,
    body: data,
    theme: "plain",
    styles: { fontSize: 10, cellPadding: 3 },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 50 } }
  });

  // Footer / Signatures
  const footerY = 150;
  doc.line(30, footerY, 90, footerY);
  doc.text("Responsável p/ Retirada", 60, footerY + 5, { align: "center" });
  
  doc.line(120, footerY, 180, footerY);
  doc.text("Arquivo Municipal (Assinatura)", 150, footerY + 5, { align: "center" });

  doc.setFontSize(8);
  doc.text(`Gerado em: ${format(new Date(), "dd/MM/yyyy HH:mm")}`, 20, 280);

  doc.save(`termo-retirada-${movimentacao.processos?.numero_processo}.pdf`);
};

export const generateReturnTerm = (movimentacao: any) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("PREFEITURA MUNICIPAL", pageWidth / 2, 20, { align: "center" });
  doc.setFontSize(12);
  doc.text("TERMO DE DEVOLUÇÃO DE PROCESSO", pageWidth / 2, 28, { align: "center" });
  doc.setLineWidth(0.5);
  doc.line(20, 35, pageWidth - 20, 35);

  const data = [
    ["Protocolo:", `${movimentacao.processos?.numero_processo}/${movimentacao.processos?.ano}`],
    ["Secretaria:", movimentacao.secretaria_solicitante],
    ["Data da Retirada:", format(new Date(movimentacao.data_retirada), "dd/MM/yyyy")],
    ["Data da Devolução:", format(new Date(movimentacao.data_devolucao), "dd/MM/yyyy 'às' HH:mm")],
    ["Servidor que Devolveu:", movimentacao.servidor_devolveu || "---"],
    ["Observação Devolução:", movimentacao.observacao_devolucao || "Nenhuma"]
  ];

  autoTable(doc, {
    startY: 45,
    body: data,
    theme: "plain",
    styles: { fontSize: 10, cellPadding: 3 },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 50 } }
  });

  const footerY = 150;
  doc.line( pageWidth / 2 - 30, footerY, pageWidth / 2 + 30, footerY);
  doc.text("Responsável pela Devolução", pageWidth / 2, footerY + 5, { align: "center" });

  doc.save(`termo-devolucao-${movimentacao.processos?.numero_processo}.pdf`);
};
