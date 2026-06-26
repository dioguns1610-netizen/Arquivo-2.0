import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, RefreshCw, Upload, XCircle, ChevronLeft, ChevronRight, Search, Database } from "lucide-react";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface ImportTabProps {
  importData: any[];
  importMode: "standard" | "legacy_2010";
  setImportMode: (mode: "standard" | "legacy_2010") => void;
  validationReport: any;
  isImporting: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onExcelImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onDownloadTemplate: () => void;
  onProcessImport: () => void;
  onCancel: () => void;
  unidades: any[];
  selectedUnidadeId: string | null;
  setSelectedUnidadeId: (id: string | null) => void;
}

export function ImportTab({ 
  importData, 
  importMode,
  setImportMode,
  validationReport, 
  isImporting, 
  fileInputRef, 
  onExcelImport, 
  onDownloadTemplate, 
  onProcessImport,
  onCancel,
  unidades,
  selectedUnidadeId,
  setSelectedUnidadeId
}: ImportTabProps) {
  const [activeView, setActiveView] = useState<"all" | "valid" | "duplicates" | "invalid">("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  const filteredData = importData.filter(row => {
    let matchesView = true;
    if (activeView === 'valid') {
      matchesView = row.status === 'valid';
    } else if (activeView === 'duplicates') {
      matchesView = row.status === 'duplicate';
    } else if (activeView === 'invalid') {
      matchesView = row.status === 'invalid';
    }
    
    if (!matchesView) return false;

    if (!searchTerm) return true;
    
    const searchLower = searchTerm.toLowerCase();
    const searchableString = JSON.stringify(row).toLowerCase();
    return searchableString.includes(searchLower);
  });

  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const paginatedData = filteredData.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
    }
  };

  return (
    <Card className="border-none shadow-soft">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="space-y-4">
            <div>
              <CardTitle className="text-sm font-black uppercase tracking-widest">Importação em Massa</CardTitle>
              <CardDescription>Carregue processos a partir de planilhas Excel.</CardDescription>
            </div>
            
            <div className="flex gap-2 p-1 bg-slate-100 rounded-xl w-fit">
              <Button 
                variant={importMode === 'standard' ? 'default' : 'ghost'} 
                size="sm" 
                className={cn("rounded-lg h-8 text-[10px] font-bold uppercase tracking-wider", importMode === 'standard' && "shadow-soft")}
                onClick={() => setImportMode('standard')}
              >
                Padrão SGAM
              </Button>
              <Button 
                variant={importMode === 'legacy_2010' ? 'default' : 'ghost'} 
                size="sm" 
                className={cn("rounded-lg h-8 text-[10px] font-bold uppercase tracking-wider", importMode === 'legacy_2010' && "shadow-soft")}
                onClick={() => setImportMode('legacy_2010')}
              >
                Legado 2010
              </Button>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={onDownloadTemplate}>
            <Download className="w-4 h-4 mr-2" /> Planilha Modelo
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex flex-col items-center justify-center border-2 border-dashed border-slate-100 rounded-3xl p-10 bg-slate-50/50">
          <FileSpreadsheet className="w-12 h-12 text-slate-300 mb-4" />
          <h4 className="font-bold text-slate-700">Arraste sua planilha aqui</h4>
          <p className="text-xs text-muted-foreground mb-6">Suporta arquivos .xlsx e .xls</p>
          <div className="w-64">
            <Label htmlFor="excel-import" className="flex items-center justify-center w-full h-12 bg-primary text-primary-foreground rounded-2xl cursor-pointer hover:bg-primary/90 transition-all shadow-soft">
              <Upload className="w-4 h-4 mr-2" /> Selecionar Arquivo
            </Label>
            <Input 
              id="excel-import" 
              type="file" 
              accept=".xlsx, .xls, .xlsm" 
              className="hidden" 
              ref={fileInputRef}
              onChange={(e) => {
                onExcelImport(e);
                setCurrentPage(1);
              }} 
            />
          </div>
        </div>

        {importData.length > 0 && (
          <div className="space-y-6 animate-in slide-in-from-bottom-4">
            <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 space-y-4">
              <div className="flex items-center gap-3">
                <Database className="w-5 h-5 text-primary" />
                <h4 className="font-bold text-slate-700">Destino da Importação</h4>
              </div>
              <p className="text-xs text-muted-foreground">Selecione a unidade física onde esses processos serão arquivados.</p>
              
              <div className="max-w-md">
                <Label className="text-[10px] font-black uppercase tracking-wider mb-2 block">Unidade de Arquivo</Label>
                <Select value={selectedUnidadeId || ""} onValueChange={setSelectedUnidadeId}>
                  <SelectTrigger className="bg-white rounded-xl border-slate-200 h-12">
                    <SelectValue placeholder="Selecione a unidade..." />
                  </SelectTrigger>
                  <SelectContent>
                    {unidades.map((u) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Separator />
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              <button 
                onClick={() => { setActiveView('all'); setCurrentPage(1); }}
                className={cn(
                  "flex items-center gap-3 p-4 rounded-2xl border transition-all text-left",
                  activeView === 'all' ? "bg-slate-50 border-slate-300 ring-2 ring-slate-500/10" : "bg-white border-slate-100 hover:bg-slate-50"
                )}
              >
                <FileSpreadsheet className="w-8 h-8 text-slate-400" />
                <div>
                  <p className="text-2xl font-black text-slate-700">{importData.length}</p>
                  <p className="text-[10px] font-bold uppercase text-slate-600 tracking-widest">Todos</p>
                </div>
              </button>
              <button 
                onClick={() => { setActiveView('valid'); setCurrentPage(1); }}
                className={cn(
                  "flex items-center gap-3 p-4 rounded-2xl border transition-all text-left",
                  activeView === 'valid' ? "bg-emerald-50 border-emerald-200 ring-2 ring-emerald-500/20" : "bg-white border-slate-100 hover:bg-slate-50"
                )}
              >
                <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                <div>
                  <p className="text-2xl font-black text-emerald-700">{validationReport.valid}</p>
                  <p className="text-[10px] font-bold uppercase text-emerald-600 tracking-widest">Registros Válidos</p>
                </div>
              </button>
              <button 
                onClick={() => { setActiveView('duplicates'); setCurrentPage(1); }}
                className={cn(
                  "flex items-center gap-3 p-4 rounded-2xl border transition-all text-left",
                  activeView === 'duplicates' ? "bg-amber-50 border-amber-200 ring-2 ring-amber-500/20" : "bg-white border-slate-100 hover:bg-slate-50"
                )}
              >
                <AlertCircle className="w-8 h-8 text-amber-500" />
                <div>
                  <p className="text-2xl font-black text-amber-700">{validationReport.duplicates}</p>
                  <p className="text-[10px] font-bold uppercase text-amber-600 tracking-widest">Duplicados</p>
                </div>
              </button>
              <button 
                onClick={() => { setActiveView('invalid'); setCurrentPage(1); }}
                className={cn(
                  "flex items-center gap-3 p-4 rounded-2xl border transition-all text-left",
                  activeView === 'invalid' ? "bg-rose-50 border-rose-200 ring-2 ring-rose-500/20" : "bg-white border-slate-100 hover:bg-slate-50"
                )}
              >
                <XCircle className="w-8 h-8 text-rose-500" />
                <div>
                  <p className="text-2xl font-black text-rose-700">{validationReport.invalid}</p>
                  <p className="text-[10px] font-bold uppercase text-rose-600 tracking-widest">Campos Inválidos</p>
                </div>
              </button>
            </div>

            <div className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <h5 className="text-xs font-black uppercase tracking-widest text-muted-foreground">
                  Preview dos Dados ({filteredData.length} encontrados)
                </h5>
                <div className="relative w-full md:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input 
                    placeholder="Buscar no preview..." 
                    className="pl-9 h-9 text-xs rounded-xl border-slate-200 focus:ring-primary/20"
                    value={searchTerm}
                    onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-100 overflow-hidden bg-white">
                <ScrollArea className="h-[400px]">
                  <Table>
                    <TableHeader className="bg-slate-50 sticky top-0 z-10 shadow-sm">
                      <TableRow>
                        <TableHead className="text-[10px] font-black">{importMode === 'legacy_2010' ? 'ID Excel' : 'Número/Ano'}</TableHead>
                        <TableHead className="text-[10px] font-black">{importMode === 'legacy_2010' ? 'Razão Social' : 'Assunto'}</TableHead>
                        <TableHead className="text-[10px] font-black">{importMode === 'legacy_2010' ? 'Nº Processo' : 'Secretaria'}</TableHead>
                        <TableHead className="text-[10px] font-black">Fonte Recurso</TableHead>
                        <TableHead className="text-[10px] font-black">Status / Detalhes</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedData.length > 0 ? (
                        paginatedData.map((row, i) => (
                          <TableRow key={i} className={cn(
                            row.status === 'duplicate' && "bg-amber-50/30",
                            row.status === 'invalid' && "bg-rose-50/30"
                          )}>
                            <TableCell className="font-bold text-xs">
                              {importMode === 'legacy_2010' ? (row['ID'] || row.id_arquivo?.split('-').pop()) : `${row.numero_processo}/${row.ano}`}
                            </TableCell>
                            <TableCell className="text-xs max-w-[200px] truncate">
                              {importMode === 'legacy_2010' ? row._legacy_entidade_nome : row.assunto}
                            </TableCell>
                            <TableCell className="text-xs">
                              {importMode === 'legacy_2010' ? `${row.numero_processo}/${row.ano}` : row.secretaria_empenho}
                            </TableCell>
                            <TableCell className="text-xs">
                              {row.fonte_recurso || "---"}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col gap-1">
                                <Badge variant="outline" className={cn(
                                  "text-[9px] font-black uppercase w-fit",
                                  row.status === 'valid' && "bg-emerald-50 text-emerald-600 border-emerald-200",
                                  row.status === 'duplicate' && "bg-amber-50 text-amber-600 border-amber-200",
                                  row.status === 'invalid' && "bg-rose-50 text-rose-600 border-rose-200",
                                )}>
                                  {row.status === 'valid' ? 'Válido' : row.status === 'duplicate' ? 'Duplicado' : 'Inválido'}
                                </Badge>
                                {row._error && (
                                  <span className="text-[10px] text-rose-500 font-medium">{row._error}</span>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={4} className="h-24 text-center text-slate-500 text-xs italic">
                            Nenhum registro encontrado para o filtro aplicado.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </ScrollArea>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between px-2">
                  <p className="text-[10px] text-slate-500 font-medium">
                    Página {currentPage} de {totalPages}
                  </p>
                  <div className="flex gap-2">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="h-8 w-8 p-0 rounded-lg"
                      onClick={() => handlePageChange(currentPage - 1)}
                      disabled={currentPage === 1}
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="h-8 w-8 p-0 rounded-lg"
                      onClick={() => handlePageChange(currentPage + 1)}
                      disabled={currentPage === totalPages}
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <Button variant="ghost" onClick={onCancel}>Cancelar</Button>
              <Button 
                onClick={onProcessImport} 
                disabled={validationReport.valid === 0 || isImporting}
                className="px-8 shadow-soft"
              >
                {isImporting ? (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> Importando...
                  </>
                ) : (
                  `Importar ${validationReport.valid} Registros`
                )}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
