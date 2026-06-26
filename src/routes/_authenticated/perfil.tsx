import { memo, useState, useCallback } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Camera, Loader2, User as UserIcon, Mail, Shield, Building2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { updateSelfProfile } from "@/lib/user-management.functions";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { AvatarCropModal } from "@/components/AvatarCropModal";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/perfil")({
  component: PerfilPage,
});

function PerfilPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const updateSelf = useServerFn(updateSelfProfile);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState(profile?.full_name || "");
  const [setor, setSetor] = useState(profile?.setor || "");
  const [secretaria, setSecretaria] = useState(profile?.secretaria || "");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);

  if (!profile) {
    return <div className="p-8 text-sm text-muted-foreground">Carregando perfil...</div>;
  }

  const handleAvatarSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Selecione um arquivo de imagem válido");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("A imagem deve ter no máximo 5MB");
      return;
    }
    // Open the crop/scale modal so the user can resize before uploading
    setCropFile(file);
  };

  const handleCropConfirm = async (blob: Blob) => {
    try {
      setUploading(true);
      setAvatarPreview(URL.createObjectURL(blob));

      if (!profile.id) throw new Error("Sessão inválida. Recarregue a página.");

      const fileName = `avatar-${Date.now()}.jpg`;
      const filePath = `${profile.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, blob, { cacheControl: "3600", upsert: true, contentType: "image/jpeg" });

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(filePath);

      await updateSelf({ data: { avatar_url: publicUrl } });

      toast.success("Foto de perfil atualizada!");
      // Hard refresh guarantees every panel (layout/sidebar) reflects the new photo
      navigate({ to: "/" });
    } catch (err: any) {
      setAvatarPreview(null);
      const msg = err?.message || err?.details || "Erro inesperado";
      toast.error("Operação falhou", { description: msg });
    } finally {
      setUploading(false);
      setCropFile(null);
    }
  };

  const handleSave = async () => {
    if (!fullName.trim()) {
      toast.error("O nome completo é obrigatório");
      return;
    }
    try {
      setSaving(true);
      await updateSelf({
        data: {
          full_name: fullName,
          setor,
          secretaria,
        }
      });
      toast.success("Perfil atualizado com sucesso!");
      // Hard navigation to home guarantees all panels show the updated data
      navigate({ to: "/" });
    } catch (err: any) {
      const msg = err?.message || err?.details || "Erro inesperado";
      toast.error("Operação falhou", { description: msg });
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-2xl font-black tracking-tight text-foreground uppercase">Meu Perfil</h2>
        <p className="text-sm text-muted-foreground">Atualize sua foto e suas informações pessoais.</p>
      </div>

      <div className="bg-card rounded-3xl p-8 shadow-gold border-2 border-gold/60 space-y-8">
        {/* Avatar */}
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <div className="relative group">
            <div className="h-28 w-28 rounded-full bg-primary flex items-center justify-center text-2xl font-black text-primary-foreground border-4 border-white shadow-premium overflow-hidden">
              {avatarPreview || profile.avatar_url ? (
                <img src={avatarPreview || profile.avatar_url || undefined} alt="Avatar" className="h-full w-full object-cover" />
              ) : (
                profile.full_name?.substring(0, 2).toUpperCase() || "??"
              )}
            </div>
            <label className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity">
              {uploading ? (
                <Loader2 className="h-6 w-6 text-white animate-spin" />
              ) : (
                <Camera className="h-6 w-6 text-white" />
              )}
              <input
                type="file"
                className="hidden"
                accept="image/*"
                onChange={handleAvatarSelect}
                disabled={uploading}
              />
            </label>
          </div>
          <div className="text-center sm:text-left">
            <p className="text-lg font-black text-foreground">{profile.full_name}</p>
            <p className="text-sm text-muted-foreground flex items-center gap-1.5 justify-center sm:justify-start">
              <Mail className="h-3.5 w-3.5" /> {profile.email}
            </p>
            <Badge variant="outline" className="mt-2 text-[10px] font-black uppercase tracking-widest">
              <Shield className="h-3 w-3 mr-1" /> {profile.role}
            </Badge>
            <p className="text-[11px] text-muted-foreground mt-2">
              Clique na foto para alterar (máx. 5MB)
            </p>
          </div>
        </div>

        {/* Form */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
          <div className="space-y-2 md:col-span-2">
            <Label className="text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5">
              <UserIcon className="h-3 w-3" /> Nome Completo
            </Label>
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="h-11 rounded-xl"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5">
              <Building2 className="h-3 w-3" /> Setor
            </Label>
            <Input
              value={setor}
              onChange={(e) => setSetor(e.target.value)}
              className="h-11 rounded-xl"
              placeholder="Ex: Arquivo Geral"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5">
              <Building2 className="h-3 w-3" /> Secretaria
            </Label>
            <Input
              value={secretaria}
              onChange={(e) => setSecretaria(e.target.value)}
              className="h-11 rounded-xl"
              placeholder="Ex: Poder Executivo"
            />
          </div>
        </div>

        <div className="flex justify-end pt-4 border-t border-slate-100">
          <Button
            onClick={handleSave}
            disabled={saving}
            className="rounded-xl font-black uppercase tracking-widest gap-2"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Salvar Alterações
          </Button>
        </div>
      </div>

      <AvatarCropModal
        file={cropFile}
        open={!!cropFile}
        uploading={uploading}
        onCancel={() => setCropFile(null)}
        onConfirm={handleCropConfirm}
      />
    </div>
  );
}
