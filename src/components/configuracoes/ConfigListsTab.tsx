import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Plus, Trash2 } from "lucide-react";

interface ConfigListProps {
  title: string;
  items: string[];
  onAdd: (value: string) => void;
  onRemove: (index: number) => void;
}

function ConfigListCard({ title, items, onAdd, onRemove }: ConfigListProps) {
  const [inputValue, setInputValue] = React.useState("");

  const handleAdd = () => {
    if (inputValue.trim()) {
      onAdd(inputValue.trim());
      setInputValue("");
    }
  };

  return (
    <Card className="border-none shadow-soft flex flex-col">
      <CardHeader className="pb-3">
        <CardTitle className="text-xs font-black uppercase tracking-widest text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col gap-4">
        <div className="flex gap-2">
          <Input 
            placeholder="Novo item..." 
            value={inputValue}
            onChange={e => setInputValue(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAdd()}
          />
          <Button size="icon" variant="secondary" onClick={handleAdd} className="shrink-0">
            <Plus className="w-4 h-4" />
          </Button>
        </div>
        <div className="flex-1 max-h-[200px] overflow-y-auto space-y-1 pr-1">
          {items.map((item, i) => (
            <div key={i} className="flex items-center justify-between group p-2 rounded-lg hover:bg-slate-50 transition-colors">
              <span className="text-sm font-medium">{item}</span>
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => onRemove(i)}
                className="h-7 w-7 opacity-0 group-hover:opacity-100 text-rose-500 hover:text-rose-600 hover:bg-rose-50 transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          ))}
          {items.length === 0 && (
            <p className="text-center py-4 text-xs text-muted-foreground italic">Lista vazia</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

import React from "react";
import { Save, User } from "lucide-react";

interface EstruturaFisicaCardProps {
  items: string[];
  responsaveis: Record<string, string>;
  onAdd: (value: string) => void;
  onRemove: (index: number) => void;
  onSetResponsavel: (setor: string, responsavel: string) => void;
}

function EstruturaFisicaCard({ items, responsaveis, onAdd, onRemove, onSetResponsavel }: EstruturaFisicaCardProps) {
  const [nome, setNome] = React.useState("");
  const [responsavel, setResponsavel] = React.useState("");

  const handleAdd = () => {
    const n = nome.trim();
    if (!n) return;
    onAdd(n);
    if (responsavel.trim()) onSetResponsavel(n, responsavel.trim());
    setNome("");
    setResponsavel("");
  };

  return (
    <Card className="border-none shadow-soft flex flex-col md:col-span-2">
      <CardHeader className="pb-3">
        <CardTitle className="text-xs font-black uppercase tracking-widest text-muted-foreground">
          Estrutura Física & Responsável
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
          <Input
            placeholder="Nome da estrutura..."
            value={nome}
            onChange={e => setNome(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAdd()}
          />
          <Input
            placeholder="Servidor responsável..."
            value={responsavel}
            onChange={e => setResponsavel(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAdd()}
          />
          <Button size="icon" variant="secondary" onClick={handleAdd} className="shrink-0">
            <Plus className="w-4 h-4" />
          </Button>
        </div>
        <div className="flex-1 max-h-[240px] overflow-y-auto space-y-1 pr-1">
          {items.map((item, i) => (
            <div key={i} className="flex items-center gap-2 group p-2 rounded-lg hover:bg-slate-50 transition-colors">
              <span className="text-sm font-medium w-1/3 shrink-0 truncate">{item}</span>
              <div className="flex-1 relative">
                <User className="w-3.5 h-3.5 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="h-8 pl-7 text-sm"
                  placeholder="Responsável..."
                  value={responsaveis[item] || ""}
                  onChange={e => onSetResponsavel(item, e.target.value)}
                />
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onRemove(i)}
                className="h-7 w-7 opacity-0 group-hover:opacity-100 text-rose-500 hover:text-rose-600 hover:bg-rose-50 transition-all shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          ))}
          {items.length === 0 && (
            <p className="text-center py-4 text-xs text-muted-foreground italic">Lista vazia</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

interface ConfigListsTabProps {
  localConfigs: any;
  setoresResponsaveis: Record<string, string>;
  onAdd: (key: any, value: string) => void;
  onRemove: (key: any, index: number) => void;
  onSetResponsavel: (setor: string, responsavel: string) => void;
  onSave: () => void;
}

export function ConfigListsTab({ localConfigs, setoresResponsaveis, onAdd, onRemove, onSetResponsavel, onSave }: ConfigListsTabProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <ConfigListCard 
          title="Secretarias / Departamentos" 
          items={localConfigs.secretarias} 
          onAdd={(val) => onAdd('secretarias', val)}
          onRemove={(i) => onRemove('secretarias', i)}
        />
        <ConfigListCard 
          title="Tipos de Processo" 
          items={localConfigs.tipos_processo} 
          onAdd={(val) => onAdd('tipos_processo', val)}
          onRemove={(i) => onRemove('tipos_processo', i)}
        />
        <ConfigListCard 
          title="Status Personalizados" 
          items={localConfigs.status_personalizados} 
          onAdd={(val) => onAdd('status_personalizados', val)}
          onRemove={(i) => onRemove('status_personalizados', i)}
        />
        <EstruturaFisicaCard
          items={localConfigs.setores_arquivo}
          responsaveis={setoresResponsaveis}
          onAdd={(val) => onAdd('setores_arquivo', val)}
          onRemove={(i) => onRemove('setores_arquivo', i)}
          onSetResponsavel={onSetResponsavel}
        />
      </div>
      <div className="flex justify-end pt-4">
        <Button onClick={onSave} className="shadow-soft px-8">
          <Save className="w-4 h-4 mr-2" /> Salvar Listas
        </Button>
      </div>
    </div>
  );
}
