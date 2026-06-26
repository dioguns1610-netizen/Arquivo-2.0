import { memo, useState, useMemo, useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useEntidades, useEntidadeMutations, Entidade } from "@/hooks/use-entidades";
import { useAuth } from "@/hooks/use-auth";
import { 
  Users, 
  Search, 
  Plus, 
  Edit2, 
  Trash2, 
  Building2, 
  User, 
  Phone, 
  Mail, 
  MapPin,
  FileText,
  MoreVertical,
  CheckCircle2,
  XCircle,
  AlertTriangle
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MaskedInput } from "@/components/MaskedInput";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { 
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const entidadeSchema = z.object({
  tipo: z.enum(["PF", "PJ"]),
  nome_razao_social: z.string().min(3, "Mínimo 3 caracteres"),
  documento: z.string().min(11, "Documento inválido"),
  email: z.string().email("E-mail inválido").optional().or(z.literal("")),
  telefone: z.string().optional(),
  cidade: z.string().optional(),
  uf: z.string().length(2, "UF deve ter 2 letras").optional().or(z.literal("")),
});

export const Route = createFileRoute("/_authenticated/entidades")({
  component: EntidadesPage,
});

function EntidadesPage() {
  const { permissions } = useAuth();
  const canManageEntities = permissions?.canManageEntities;
  const [searchTerm, setSearchTerm] = useState("");
  const { data: entidades, isLoading } = useEntidades(searchTerm);
  const { create, update, remove } = useEntidadeMutations();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedEntidade, setSelectedEntidade] = useState<Entidade | null>(null);

  const form = useForm<z.infer<typeof entidadeSchema>>({
    resolver: zodResolver(entidadeSchema),
    defaultValues: {
      tipo: "PF",
      nome_razao_social: "",
      documento: "",
      email: "",
      telefone: "",
      cidade: "",
      uf: "",
    },
  });

  const handleEdit = (entidade: Entidade) => {
    setSelectedEntidade(entidade);
    form.reset({
      tipo: entidade.tipo as "PF" | "PJ",
      nome_razao_social: entidade.nome_razao_social,
      documento: entidade.documento,
      email: entidade.email || "",
      telefone: entidade.telefone || "",
      cidade: entidade.cidade || "",
      uf: (entidade.uf || "") as any,
    });
    setIsModalOpen(true);
  };

  const handleAddNew = () => {
    setSelectedEntidade(null);
    form.reset({
      tipo: "PF",
      nome_razao_social: "",
      documento: "",
      email: "",
      telefone: "",
      cidade: "",
      uf: "",
    });
    setIsModalOpen(true);
  };

  const onSubmit = async (values: z.infer<typeof entidadeSchema>) => {
    if (selectedEntidade) {
      await update.mutateAsync({ id: selectedEntidade.id, ...values });
    } else {
      await create.mutateAsync(values);
    }
    setIsModalOpen(false);
  };

  const handleDelete = async () => {
    if (selectedEntidade) {
      await remove.mutateAsync(selectedEntidade.id);
      setIsDeleteDialogOpen(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-3xl font-black tracking-tight text-foreground uppercase">Entidades</h2>
          <p className="text-sm text-muted-foreground">Gerencie pessoas físicas e jurídicas vinculadas aos processos.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative w-full md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Buscar..." 
              className="pl-10 h-11 shadow-soft"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          {canManageEntities && (
            <Button onClick={handleAddNew} className="h-11 shadow-soft font-black uppercase tracking-widest">
              <Plus className="w-5 h-5 mr-2" /> Novo
            </Button>
          )}
        </div>
      </div>

      <Card className="border-none shadow-soft overflow-hidden">
        <Table>
          <TableHeader className="bg-slate-50">
            <TableRow className="hover:bg-transparent border-slate-100">
              <TableHead className="font-black text-[10px] uppercase tracking-widest text-slate-500 py-5">Entidade</TableHead>
              <TableHead className="font-black text-[10px] uppercase tracking-widest text-slate-500">Documento</TableHead>
              <TableHead className="font-black text-[10px] uppercase tracking-widest text-slate-500">Contato</TableHead>
              <TableHead className="font-black text-[10px] uppercase tracking-widest text-slate-500">Localização</TableHead>
              <TableHead className="font-black text-[10px] uppercase tracking-widest text-slate-500 text-center">Processos</TableHead>
              <TableHead className="w-20"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              [1, 2, 3, 4, 5].map(i => (
                <TableRow key={i} className="animate-pulse">
                  <TableCell colSpan={6}><div className="h-12 bg-slate-50 rounded-xl" /></TableCell>
                </TableRow>
              ))
            ) : entidades && entidades.length > 0 ? (
              entidades.map((entidade) => (
                <TableRow key={entidade.id} className="hover:bg-slate-50/50 transition-colors border-slate-100 group">
                  <TableCell>
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${entidade.tipo === 'PJ' ? 'bg-indigo-50 text-indigo-600' : 'bg-emerald-50 text-emerald-600'}`}>
                        {entidade.tipo === 'PJ' ? <Building2 className="w-5 h-5" /> : <User className="w-5 h-5" />}
                      </div>
                      <div>
                        <p className="font-black text-slate-700 uppercase text-xs leading-tight">{entidade.nome_razao_social}</p>
                        <Badge variant="outline" className="text-[8px] font-black uppercase tracking-widest mt-1 border-slate-200">
                          {entidade.tipo === 'PJ' ? 'Pessoa Jurídica' : 'Pessoa Física'}
                        </Badge>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <code className="text-[10px] font-black bg-slate-100 px-2 py-1 rounded-md text-slate-600">
                      {entidade.documento}
                    </code>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      {entidade.email && (
                        <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500 lowercase">
                          <Mail className="w-3 h-3" /> {entidade.email}
                        </div>
                      )}
                      {entidade.telefone && (
                        <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500">
                          <Phone className="w-3 h-3" /> {entidade.telefone}
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                      <MapPin className="w-3 h-3" /> {entidade.cidade || '—'}/{entidade.uf || '—'}
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge className="bg-slate-100 text-slate-700 border-none font-black text-[10px] hover:bg-slate-200">
                      <FileText className="w-3 h-3 mr-1" /> {entidade.processos_count}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {canManageEntities && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="rounded-xl opacity-0 group-hover:opacity-100 transition-opacity">
                          <MoreVertical className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-40 rounded-xl p-2 shadow-xl border-slate-100">
                        <DropdownMenuItem onClick={() => handleEdit(entidade)} className="rounded-lg font-bold text-xs uppercase tracking-widest p-3 cursor-pointer">
                          <Edit2 className="w-3.5 h-3.5 mr-2" /> Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem 
                          onClick={() => { setSelectedEntidade(entidade); setIsDeleteDialogOpen(true); }}
                          className="rounded-lg font-bold text-xs uppercase tracking-widest p-3 text-destructive cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 mr-2" /> Excluir
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    )}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="h-96">
                  <div className="flex flex-col items-center justify-center text-center">
                    <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mb-4">
                      <Users className="w-8 h-8 text-slate-300" />
                    </div>
                    <h3 className="text-lg font-black text-slate-600 uppercase">Nenhuma entidade</h3>
                    <p className="text-sm text-slate-400 max-w-xs mx-auto mt-2">
                      Comece cadastrando uma nova pessoa física ou jurídica.
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Modal Cadastro/Edição */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-xl rounded-[32px] p-0 overflow-hidden border-none shadow-2xl">
          <DialogHeader className="p-8 bg-slate-50 border-b border-slate-100">
            <DialogTitle className="text-xl font-black uppercase tracking-tight flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              {selectedEntidade ? "Editar Entidade" : "Nova Entidade"}
            </DialogTitle>
            <DialogDescription className="font-medium">
              Preencha os dados básicos da pessoa física ou jurídica.
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="p-8 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="tipo"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] font-black uppercase tracking-widest text-slate-500">Tipo de Pessoa *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger className="h-11 rounded-xl shadow-soft">
                            <SelectValue placeholder="Selecione" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="rounded-xl shadow-xl">
                          <SelectItem value="PF">Pessoa Física</SelectItem>
                          <SelectItem value="PJ">Pessoa Jurídica</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage className="text-[10px] font-bold" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="documento"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] font-black uppercase tracking-widest text-slate-500">CPF / CNPJ *</FormLabel>
                      <FormControl>
                        <MaskedInput 
                          mask={form.watch("tipo") === "PF" ? "cpf" : "cnpj"}
                          placeholder={form.watch("tipo") === "PF" ? "000.000.000-00" : "00.000.000/0000-00"} 
                          className="h-11 rounded-xl shadow-soft" 
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage className="text-[10px] font-bold" />
                    </FormItem>

                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="nome_razao_social"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] font-black uppercase tracking-widest text-slate-500">Nome / Razão Social *</FormLabel>
                    <FormControl>
                      <Input placeholder="Nome completo ou empresa" className="h-11 rounded-xl shadow-soft" {...field} />
                    </FormControl>
                    <FormMessage className="text-[10px] font-bold" />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] font-black uppercase tracking-widest text-slate-500">E-mail</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="contato@exemplo.com" className="h-11 rounded-xl shadow-soft" {...field} />
                      </FormControl>
                      <FormMessage className="text-[10px] font-bold" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="telefone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] font-black uppercase tracking-widest text-slate-500">Telefone</FormLabel>
                      <FormControl>
                        <Input placeholder="(00) 00000-0000" className="h-11 rounded-xl shadow-soft" {...field} />
                      </FormControl>
                      <FormMessage className="text-[10px] font-bold" />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="col-span-2">
                  <FormField
                    control={form.control}
                    name="cidade"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[10px] font-black uppercase tracking-widest text-slate-500">Cidade</FormLabel>
                        <FormControl>
                          <Input className="h-11 rounded-xl shadow-soft" {...field} />
                        </FormControl>
                        <FormMessage className="text-[10px] font-bold" />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="uf"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] font-black uppercase tracking-widest text-slate-500">UF</FormLabel>
                      <FormControl>
                        <Input maxLength={2} placeholder="GO" className="h-11 rounded-xl shadow-soft uppercase" {...field} />
                      </FormControl>
                      <FormMessage className="text-[10px] font-bold" />
                    </FormItem>
                  )}
                />
              </div>

              <DialogFooter className="pt-6 border-t border-slate-100 flex gap-3">
                <Button variant="ghost" type="button" onClick={() => setIsModalOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit" className="px-10 shadow-soft font-black uppercase tracking-widest" disabled={create.isPending || update.isPending}>
                  {create.isPending || update.isPending ? "Salvando..." : "Salvar Cadastro"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Alerta de Exclusão */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent className="rounded-[32px] p-8 border-none shadow-2xl">
          <AlertDialogHeader>
            <div className="w-16 h-16 bg-destructive/10 text-destructive rounded-2xl flex items-center justify-center mb-6">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <AlertDialogTitle className="text-xl font-black uppercase tracking-tight">Tem certeza?</AlertDialogTitle>
            <AlertDialogDescription className="font-medium text-slate-600">
              Esta ação marcará a entidade <span className="font-black text-slate-900 uppercase">"{selectedEntidade?.nome_razao_social}"</span> como excluída. 
              Isso pode afetar a visualização em processos vinculados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-8 gap-3">
            <AlertDialogCancel className="font-bold border-none bg-slate-100 text-slate-600 hover:bg-slate-200">Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90 font-black uppercase tracking-widest px-8">
              Confirmar Exclusão
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
