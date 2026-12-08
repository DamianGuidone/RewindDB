import { useI18n } from '../i18n/I18nProvider';

export interface ExecutionPlanViewProps {
  format: string | null;
  planText: string | null;
}

type PlanNodeObject = Record<string, unknown>;

/** Normaliza la raíz del JSON de EXPLAIN (PostgreSQL envuelve en {Plan}, MySQL no). */
function rootNode(parsed: unknown): PlanNodeObject | null {
  const first = Array.isArray(parsed) ? parsed[0] : parsed;
  if (!first || typeof first !== 'object') return null;
  const record = first as PlanNodeObject;
  const plan = record.Plan;
  return plan && typeof plan === 'object' ? (plan as PlanNodeObject) : record;
}

function nodeTitle(node: PlanNodeObject): string {
  const name = ['Plan Node Type', 'Node Type', 'operation', 'OPERATION']
    .map((key) => node[key])
    .find((value) => typeof value === 'string') ?? 'Node';
  const relation = ['Relation Name', 'Index Name', 'table_name']
    .map((key) => node[key]?.toString())
    .find(Boolean);
  return relation ? `${name} · ${relation}` : String(name);
}

function nodeDetail(node: PlanNodeObject): string {
  const skip = new Set(['Plans', 'Plan', 'children', 'table', 'attached_condition', 'cost_info']);
  const parts: string[] = [];
  for (const [key, value] of Object.entries(node)) {
    if (skip.has(key)) continue;
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      parts.push(`${key}: ${value}`);
    }
    if (parts.length >= 4) break;
  }
  const cost = node.cost_info as PlanNodeObject | undefined;
  if (cost && typeof cost === 'object') {
    const total = cost.total_cost ?? cost.query_cost;
    if (total !== undefined) parts.push(`cost: ${total}`);
  }
  return parts.join(' · ');
}

function nodeChildren(node: PlanNodeObject): PlanNodeObject[] {
  const raw = node.Plans ?? node.children;
  if (!Array.isArray(raw)) return [];
  return raw.filter((child): child is PlanNodeObject =>
    typeof child === 'object' && child !== null);
}

function PlanNode({ node }: { node: PlanNodeObject }) {
  const children = nodeChildren(node);
  const detail = nodeDetail(node);
  return (
    <li>
      <strong>{nodeTitle(node)}</strong>
      {detail && <span className="note"> — {detail}</span>}
      {children.length > 0 && (
        <ul>
          {children.map((child, index) => (
            <PlanNode key={index} node={child} />
          ))}
        </ul>
      )}
    </li>
  );
}

/** Plan de ejecución (UC-31): árbol para JSON, texto para XML/texto. */
export function ExecutionPlanView({ format, planText }: ExecutionPlanViewProps) {
  const { t } = useI18n();
  if (!planText) return null;

  if (format === 'json') {
    try {
      const root = rootNode(JSON.parse(planText) as unknown);
      if (root) {
        return (
          <section className="execution-plan" aria-label={t('PlanTitle')}>
            <h4>{t('PlanTitle')}</h4>
            <ul className="plan-tree">
              <PlanNode node={root} />
            </ul>
          </section>
        );
      }
    } catch {
      // JSON no parseable: se muestra crudo abajo.
    }
  }

  return (
    <section className="execution-plan" aria-label={t('PlanTitle')}>
      <h4>{t('PlanTitle')}</h4>
      <pre className="plan-text">{planText}</pre>
    </section>
  );
}
