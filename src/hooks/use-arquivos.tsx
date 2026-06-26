import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface ArchiveNode {
  id: string;
  name: string;
  type: 'root' | 'setor' | 'sala' | 'fileira' | 'estante' | 'prateleira' | 'caixa';
  count: number;
  children: ArchiveNode[];
  path: {
    setor_arquivo?: string;
    sala?: string;
    fileira?: string;
    estante?: string;
    prateleira?: string;
    caixa?: string;
  };
}

export function useArquivos() {
  return useQuery({
    queryKey: ["arquivo-hierarquia"],
    staleTime: 5 * 60 * 1000, // 5 minutos — hierarquia muda raramente
    gcTime: 10 * 60 * 1000,
    queryFn: async () => {
      // 1. Hierarquia agregada (agrupada por setor_arquivo = Estrutura Física)
      const { data: hierarchyData, error: hError } = await supabase
        .rpc("get_arquivo_hierarchy");

      if (hError) throw hError;

      // 2. Caixas cadastradas (para estatística e exibição mesmo se vazias)
      const { data: boxes, error: bError } = await supabase
        .from("caixas")
        .select("*");

      if (bError) throw bError;

      // 3. Setores configurados (para listar estruturas mesmo sem processos)
      const { data: settingRow } = await supabase
        .from("app_settings")
        .select("value")
        .eq("key", "setores_arquivo")
        .maybeSingle();
      const configuredSetores: string[] = Array.isArray(settingRow?.value)
        ? (settingRow!.value as string[])
        : [];

      const root: ArchiveNode = {
        id: "root-virtual",
        name: "Raiz",
        type: "root",
        count: 0,
        children: [],
        path: {}
      };

      const getOrCreateChild = (parent: ArchiveNode, name: string, type: ArchiveNode["type"], path: ArchiveNode["path"]) => {
        let child = parent.children.find(c => c.name === name);
        if (!child) {
          const id = `${type}-${Object.values(path).filter(Boolean).join('-') || name}`;
          child = { id, name, type, count: 0, children: [], path };
          parent.children.push(child);
        }
        return child;
      };

      let totalProcesses = 0;
      let processesWithLoc = 0;
      const statsBySetor: Record<string, { total: number; comLoc: number; caixas: number }> = {};

      // Garante que todo setor configurado apareça como nó raiz
      configuredSetores.forEach(setor => {
        statsBySetor[setor] = { total: 0, comLoc: 0, caixas: 0 };
        getOrCreateChild(root, setor, 'root', { setor_arquivo: setor });
      });

      // Monta hierarquia a partir dos dados agregados
      hierarchyData?.forEach((row: any) => {
        const count = parseInt(row.processos_count);
        totalProcesses += count;

        const setor = row.setor_arquivo;
        if (!setor) return;

        if (!statsBySetor[setor]) {
          statsBySetor[setor] = { total: 0, comLoc: 0, caixas: 0 };
        }
        statsBySetor[setor].total += count;
        if (row.sala_galpao) statsBySetor[setor].comLoc += count;

        let currentNode = getOrCreateChild(root, setor, 'root', { setor_arquivo: setor });
        currentNode.count += count;

        if (row.sala_galpao) {
          processesWithLoc += count;
          currentNode = getOrCreateChild(currentNode, `Sala ${row.sala_galpao}`, 'sala', { ...currentNode.path, sala: row.sala_galpao });
          currentNode.count += count;
        }
        if (row.fileira) {
          currentNode = getOrCreateChild(currentNode, `Fileira ${row.fileira}`, 'fileira', { ...currentNode.path, fileira: row.fileira });
          currentNode.count += count;
        }
        if (row.estante) {
          currentNode = getOrCreateChild(currentNode, `Estante ${row.estante}`, 'estante', { ...currentNode.path, estante: row.estante });
          currentNode.count += count;
        }
        if (row.prateleira) {
          currentNode = getOrCreateChild(currentNode, `Prat. ${row.prateleira}`, 'prateleira', { ...currentNode.path, prateleira: row.prateleira });
          currentNode.count += count;
        }
        if (row.caixa) {
          currentNode = getOrCreateChild(currentNode, `Caixa ${row.caixa}`, 'caixa', { ...currentNode.path, caixa: row.caixa });
          currentNode.count += count;
        }
      });

      // Garante que caixas cadastradas apareçam mesmo sem processos
      boxes?.forEach(b => {
        const setor = (b as any).setor_arquivo;
        if (!setor) return;

        if (!statsBySetor[setor]) statsBySetor[setor] = { total: 0, comLoc: 0, caixas: 0 };
        statsBySetor[setor].caixas += 1;

        let currentNode = getOrCreateChild(root, setor, 'root', { setor_arquivo: setor });

        if (!b.sala_galpao) return;
        currentNode = getOrCreateChild(currentNode, `Sala ${b.sala_galpao}`, 'sala', { ...currentNode.path, sala: b.sala_galpao });
        if (!b.fileira) return;
        currentNode = getOrCreateChild(currentNode, `Fileira ${b.fileira}`, 'fileira', { ...currentNode.path, fileira: b.fileira });
        if (!b.estante) return;
        currentNode = getOrCreateChild(currentNode, `Estante ${b.estante}`, 'estante', { ...currentNode.path, estante: b.estante });
        if (!b.prateleira) return;
        currentNode = getOrCreateChild(currentNode, `Prat. ${b.prateleira}`, 'prateleira', { ...currentNode.path, prateleira: b.prateleira });
        if (!b.codigo) return;
        getOrCreateChild(currentNode, `Caixa ${b.codigo}`, 'caixa', { ...currentNode.path, caixa: b.codigo });
      });

      const sortNodes = (node: ArchiveNode) => {
        node.children.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
        node.children.forEach(sortNodes);
      };
      sortNodes(root);

      return {
        hierarchy: root,
        statsBySetor,
        stats: {
          total: totalProcesses,
          comLoc: processesWithLoc,
          semLoc: totalProcesses - processesWithLoc,
          totalCaixas: boxes?.length || 0
        }
      };
    }
  });
}
