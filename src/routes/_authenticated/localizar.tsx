import { memo, useState, useMemo, useCallback } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { 
  Search, 
  MapPin, 
  FileText, 
  Archive, 
  ChevronRight,
  ExternalLink,
  QrCode,
  Inbox,
  Loader2
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { QRCodeSVG } from "qrcode.react";

export const Route = createFileRoute("/_authenticated/localizar")({
  component: LocalizarPage,
});

function LocalizarPage() {
  const [query, setQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!query.trim()) return;

    setIsSearching(true);
    setHasSearched(true);

    try {
      // Busca dinâmica: qualquer parte de número, assunto, localização, etc.
      const term = query.trim();
      const isNumeric = /^\d+$/.test(term);
      const orFilters = [
        `numero_processo.ilike.%${term}%`,
        `assunto.ilike.%${term}%`,
        `secretaria_empenho.ilike.%${term}%`,
        `setor_arquivo.ilike.%${term}%`,
        `sala_galpao.ilike.%${term}%`,
        `caixa.ilike.%${term}%`,
        `codigo_localizacao_auto.ilike.%${term}%`,
        `id_legado.ilike.%${term}%`,
      ];
      if (isNumeric) {
        orFilters.push(`ano.eq.${term}`, `id_arquivo.eq.${term}`);
      }

      const { data, error } = await supabase
        .from("processos")
        .select(`
          *,
          entidades (nome_razao_social)
        `)
        .or(orFilters.join(","))
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      setResult(data);
    } catch (error) {
      // console.error(error);
    } finally {
      setIsSearching(false);
    }
  };

  const qrValue = result ? `SGAM-LOC-${result.id_arquivo || result.id}` : "";
  const processoLabel = result
    ? String(result.numero_processo || "").includes(`/${result.ano}`)
      ? result.numero_processo
      : `${result.numero_processo}/${result.ano}`
    : "";
  const locationParts = result
    ? [
        result.setor_arquivo,
        result.sala_galpao ? `Sala/Galpão ${result.sala_galpao}` : null,
        result.fileira ? `Fileira ${result.fileira}` : null,
        result.estante ? `Estante ${result.estante}` : null,
        result.prateleira ? `Prateleira ${result.prateleira}` : null,
      ].filter(Boolean)
    : [];
  const storageParts = result
    ? [
        result.caixa ? `Caixa Nº ${result.caixa}` : null,
        result.pasta ? `Pasta ${result.pasta}` : null,
        result.volume ? `Volume ${result.volume}` : null,
      ].filter(Boolean)
    : [];

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="text-center space-y-4">
        <h2 className="text-4xl font-black tracking-tight text-foreground uppercase">Localizar Processo</h2>
        <p className="text-muted-foreground max-w-lg mx-auto">
          Busque por número do processo, ano, código de arquivo ou número da caixa para encontrar a localização física exata.
        </p>
      </div>

      <div className="relative group">
        <form onSubmit={handleSearch} className="relative z-10 flex gap-3 p-2 bg-white rounded-3xl shadow-soft border border-slate-100 transition-all focus-within:shadow-lg focus-within:border-primary/20">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-300 group-focus-within:text-primary transition-colors" />
            <Input 
              placeholder="Ex: 123, 2024, ARQ-456 ou CX-01..." 
              className="h-14 pl-12 border-none bg-transparent text-lg focus-visible:ring-0"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <Button type="submit" className="h-14 px-10 rounded-2xl shadow-soft font-black uppercase tracking-widest">
            {isSearching ? <Loader2 className="w-5 h-5 animate-spin" /> : "Buscar"}
          </Button>
        </form>
      </div>

      {isSearching ? (
        <Card className="border-none shadow-soft overflow-hidden animate-pulse">
          <div className="h-48 bg-slate-50" />
          <CardContent className="p-8 space-y-6">
            <Skeleton className="h-8 w-1/3" />
            <div className="grid grid-cols-2 gap-6">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          </CardContent>
        </Card>
      ) : result ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in slide-in-from-bottom-6 duration-500">
          <Card className="md:col-span-2 border-none shadow-soft overflow-hidden">
            <div className="bg-primary p-8 text-white relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-3xl" />
              <div className="relative z-10 flex justify-between items-start">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary-foreground/70 mb-1">Localização Identificada</p>
                  <h3 className="text-3xl font-black uppercase">Processo {processoLabel}</h3>
                </div>
                <Link to={`/processos/${result.id}` as any}>
                  <Button variant="secondary" size="sm" className="rounded-xl shadow-soft font-bold">
                    Ver Detalhes <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                </Link>
              </div>
            </div>
            <CardContent className="p-8">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                <div className="space-y-6">
                  <div className="flex gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center shrink-0">
                      <MapPin className="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1">Endereço Físico</p>
                      <p className="text-lg font-bold text-slate-700">
                        {locationParts.length > 0 ? locationParts.join(" • ") : "Localização não informada"}
                      </p>
                      <p className="text-sm text-slate-500">
                        {result.responsavel ? `Responsável: ${result.responsavel}` : "Responsável não informado"}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center shrink-0">
                      <Archive className="w-6 h-6 text-amber-600" />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1">Unidade de Armazenamento</p>
                      <p className="text-lg font-bold text-slate-700">
                        {storageParts.length > 0 ? storageParts.join(" • ") : "Fora de caixa"}
                      </p>
                      <p className="text-sm text-slate-500">
                        {result.codigo_localizacao_auto
                          ? `Código: ${result.codigo_localizacao_auto}`
                          : result.id_arquivo
                            ? `ID do Arquivo: ${result.id_arquivo}`
                            : "Código não informado"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-2">Resumo do Conteúdo</p>
                    <p className="text-xs font-bold text-slate-700 mb-1">{result.assunto}</p>
                    <p className="text-[10px] font-medium text-slate-500 uppercase tracking-widest">
                      {result.entidades?.nome_razao_social || "Interessado não informado"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={result.status === 'arquivado' ? 'secondary' : 'default'} className="uppercase font-black text-[9px] tracking-widest">
                      {result.status}
                    </Badge>
                    <Badge variant="outline" className="uppercase font-black text-[9px] tracking-widest">
                      {result.status_arquivo_fisico || 'Desconhecido'}
                    </Badge>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-none shadow-soft flex flex-col items-center justify-center p-8 text-center bg-white">
            <div className="mb-6 p-4 bg-slate-50 rounded-3xl border border-slate-100 shadow-inner">
              <QRCodeSVG value={qrValue} size={150} level="H" includeMargin />
            </div>
            <h4 className="text-sm font-black uppercase tracking-widest mb-2">QR Code de Localização</h4>
            <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">
              Identificador único de arquivo para consulta rápida via mobile.
            </p>
            <Button variant="ghost" size="sm" className="mt-4 text-xs font-bold text-primary" onClick={() => window.print()}>
              <ExternalLink className="w-3.5 h-3.5 mr-2" /> Imprimir Etiqueta
            </Button>
          </Card>
        </div>
      ) : hasSearched && !isSearching && (
        <Card className="border-none shadow-soft bg-slate-50/50 py-20 text-center animate-in zoom-in-95 duration-300">
          <CardContent className="flex flex-col items-center justify-center">
            <div className="w-20 h-20 bg-white rounded-3xl shadow-soft flex items-center justify-center mb-6">
              <Inbox className="w-10 h-10 text-slate-200" />
            </div>
            <h3 className="text-xl font-black text-slate-700 uppercase">Nenhum resultado</h3>
            <p className="text-muted-foreground max-w-xs mx-auto mt-2">
              Não encontramos nenhum processo ou caixa com o termo "<span className="font-bold text-slate-900">{query}</span>".
            </p>
            <Button variant="link" className="mt-4 text-primary font-bold uppercase tracking-widest text-xs" onClick={() => {setQuery(""); setHasSearched(false);}}>
              Limpar Busca
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
