import type { BpuArticle } from '../types/business';

let cachedBpu: BpuArticle[] | null = null;

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') {
        i++;
      }
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) {
      rows.push(row);
    }
  }

  return rows;
}

export async function loadBpuCatalog(): Promise<BpuArticle[]> {
  if (cachedBpu) {
    return cachedBpu;
  }

  const response = await fetch('/assets/aistudio/bpu_facturation_91fe8d6d');
  if (!response.ok) {
    throw new Error('Impossible de charger le bordereau des prix unitaires (BPU).');
  }

  const csvText = await response.text();
  const rows = parseCsvRows(csvText);
  if (rows.length <= 1) {
    cachedBpu = [];
    return cachedBpu;
  }

  // Skip header row: Code Article,Famille,Chapitre,Désignation,Unité,Prix Unitaire (DA),Est Pourcentage,Type Prestation
  const articles: BpuArticle[] = [];
  for (let i = 1; i < rows.length; i++) {
    const cols = rows[i];
    if (cols.length < 6) continue;
    const rawPrice = Number.parseFloat((cols[5] || '0').replace(',', '.'));
    articles.push({
      code: cols[0] || '',
      famille: cols[1] || 'Autre',
      chapitre: cols[2] || 'Général',
      designation: cols[3] || '',
      unite: cols[4] || 'U',
      prixUnitaire: Number.isFinite(rawPrice) ? rawPrice : 0,
      estPourcentage: (cols[6] || '').toUpperCase() === 'OUI',
      typePrestation: cols[7] || 'Unitaire',
    });
  }

  cachedBpu = articles;
  return cachedBpu;
}

export function formatBpuLineDescription(article: BpuArticle): string {
  const base = `[${article.code}] ${article.designation}`;
  const withUnit = article.unite ? `${base} (${article.unite})` : base;
  return withUnit.slice(0, 200);
}
