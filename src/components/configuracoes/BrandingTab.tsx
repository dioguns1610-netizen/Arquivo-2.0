import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ImageIcon, RefreshCw, Save, Upload } from "lucide-react";

interface BrandingTabProps {
  brandingForm: any;
  setBrandingForm: (val: any) => void;
  uploadingLogo: boolean;
  onSave: () => void;
  onLogoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export function BrandingTab({ brandingForm, setBrandingForm, uploadingLogo, onSave, onLogoUpload }: BrandingTabProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="lg:col-span-2 border-none shadow-soft">
        <CardHeader>
          <CardTitle className="text-sm font-black uppercase tracking-widest">Identidade Visual</CardTitle>
          <CardDescription>Personalize o nome e as marcas institucionais do sistema.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Nome da Organização</Label>
              <Input 
                value={brandingForm.org_name} 
                onChange={e => setBrandingForm((f: any) => ({ ...f, org_name: e.target.value }))}
                placeholder="Ex: PREFEITURA MUNICIPAL DE GOIÂNIA"
                maxLength={400}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Sigla do Sistema</Label>
              <Input 
                value={brandingForm.system_name} 
                onChange={e => setBrandingForm((f: any) => ({ ...f, system_name: e.target.value }))}
                placeholder="Ex: SGAM"
                maxLength={20}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Subtítulo / Secretaria</Label>
            <Input 
              value={brandingForm.subtitle} 
              onChange={e => setBrandingForm((f: any) => ({ ...f, subtitle: e.target.value }))}
              placeholder="Ex: Secretaria Municipal de Administração"
              maxLength={400}
            />
          </div>
          <div className="pt-4 flex justify-end">
            <Button onClick={onSave} className="shadow-soft px-8">
              <Save className="w-4 h-4 mr-2" /> Salvar Alterações
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-none shadow-soft">
        <CardHeader>
          <CardTitle className="text-sm font-black uppercase tracking-widest">Logotipo</CardTitle>
          <CardDescription>Upload da marca principal (PNG/SVG).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex flex-col items-center gap-4">
            <div className="relative group w-32 h-32 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden transition-all hover:border-primary/50">
              {brandingForm.logo_url ? (
                <img src={brandingForm.logo_url} alt="Logo Preview" className="w-full h-full object-contain p-2" />
              ) : (
                <ImageIcon className="w-10 h-10 text-slate-300" />
              )}
              {uploadingLogo && (
                <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
                  <RefreshCw className="w-6 h-6 animate-spin text-primary" />
                </div>
              )}
            </div>
            <div className="w-full">
              <Label htmlFor="logo-upload" className="flex flex-col items-center justify-center w-full h-10 border border-slate-200 rounded-xl bg-white hover:bg-slate-50 cursor-pointer transition-colors">
                <div className="flex items-center text-xs font-bold text-slate-600 uppercase tracking-widest">
                  <Upload className="w-3.5 h-3.5 mr-2" /> Alterar Logo
                </div>
                <Input id="logo-upload" type="file" accept="image/*" className="hidden" onChange={onLogoUpload} />
              </Label>
            </div>
          </div>
          <Separator />
          <div className="text-[10px] text-muted-foreground text-center space-y-1">
            <p>Formatos: PNG, SVG, JPG</p>
            <p>Recomendado: fundo transparente, proporção 1:1</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
