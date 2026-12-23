import { useMemo, useState } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight, Search } from 'lucide-react';
import type { CoursesData } from '../lib/api';

interface CurriculumViewProps {
  courses: CoursesData;
  onSelectConceptForTutor: (conceptId: string) => void;
  onSendRuleToTutor: (conceptId: string, ruleId: string) => void;
}

export function CurriculumView({
  courses,
  onSelectConceptForTutor,
  onSendRuleToTutor,
}: CurriculumViewProps) {
  const [ruleSearch, setRuleSearch] = useState('');
  const [selectedArea, setSelectedArea] = useState<string>('ALL');

  const filteredRules = useMemo(() => {
    const q = ruleSearch.trim().toLowerCase();
    return courses.rules.filter((r) => {
      const areaOk = selectedArea === 'ALL' || r.area === selectedArea;
      const queryOk =
        !q ||
        r.id.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q);
      return areaOk && queryOk;
    });
  }, [courses.rules, ruleSearch, selectedArea]);

  return (
    <div className="mx-auto max-w-[1360px] px-6 py-8 space-y-10">
      <div className="border-b border-[#DDD1BE] pb-5">
        <p className="text-xs font-medium text-[#766B5F]">
          One Source of Truth · Tandem Curriculum & Taxonomy
        </p>
        <h1 className="mt-1 font-display text-[28px] font-semibold tracking-tight text-[#25201C]">
          12 modules, 18 concepts & 47 diagnostic rules
        </h1>
      </div>

      {/* 12-Module Learning Road */}
      <section aria-label="12-module learning road">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-[#25201C]">
            Learning Road (M1 to M12)
          </h2>
          <p className="text-xs text-[#766B5F]">
            Core concepts include coding exercises & 5 quiz items · SQL includes read-only task
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {courses.modules.map((mod, idx) => {
            const modConcepts = courses.concepts.filter((c) => c.moduleId === mod.id);
            const bandClasses = [
              'bg-[#E9EFF5] text-[#1F4060]',
              'bg-[#F9ECE6] text-[#993B24]',
              'bg-[#E6F2EC] text-[#1B5641]',
              'bg-[#FBF1DC] text-[#7E4E0B]',
            ][idx % 4];
            return (
              <div
                key={mod.id}
                className="flex flex-col overflow-hidden rounded-xl border border-[#DDD1BE] bg-[#FFFBF4]"
              >
                <div className={`border-b border-[#DDD1BE]/70 px-4 py-2.5 ${bandClasses}`}>
                  <h3 className="text-sm font-semibold">
                    {mod.code}. {mod.title}
                  </h3>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <p className="text-xs leading-relaxed text-[#766B5F]">{mod.summary}</p>
                  <ul className="mt-3.5 space-y-1.5 border-t border-[#DDD1BE] pt-3">
                  {modConcepts.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => onSelectConceptForTutor(c.id)}
                        className="group flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-[#ECE3D3]"
                      >
                        <span className="min-w-0 truncate">
                          <span
                            className={`font-medium ${
                              c.tier === 'core'
                                ? 'text-[#B5482D]'
                                : c.tier === 'sql'
                                  ? 'text-[#A96B10]'
                                  : 'text-[#25201C]'
                            }`}
                          >
                            {c.title}
                          </span>
                          <span className="ml-1.5 font-mono text-[10.5px] text-[#9B8F80]">
                            {c.tier === 'core' ? 'core' : c.tier === 'sql' ? 'sql' : 'ext'}
                          </span>
                        </span>
                        <ArrowRight className="h-3 w-3 shrink-0 text-[#9B8F80] transition-transform group-hover:translate-x-0.5 group-hover:text-[#1F4060]" />
                      </button>
                    </li>
                  ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 47 Diagnostic Rules Distribution & Searchable Table */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start" aria-label="47 diagnostic rules">
        <div className="rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] p-5 lg:col-span-4">
          <h2 className="font-display text-lg font-semibold text-[#25201C]">
            Rules by area (47)
          </h2>
          <p className="mt-1 text-xs text-[#766B5F]">
            Click an area button below to filter the diagnostic library.
          </p>
          <div className="mt-4 h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={courses.rule_area_counts}
                layout="vertical"
                margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
              >
                <XAxis type="number" hide />
                <YAxis
                  type="category"
                  dataKey="area"
                  width={106}
                  tick={{ fontSize: 11.5, fill: '#574D44' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F1F3F6' }}
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E5EC', fontSize: 12 }}
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={16} isAnimationActive={false}>
                  {courses.rule_area_counts.map((entry) => (
                    <Cell
                      key={entry.area}
                      fill={selectedArea === entry.area ? '#1F4060' : '#216B51'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedArea('ALL')}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                selectedArea === 'ALL'
                  ? 'bg-[#1F4060] text-white'
                  : 'border border-[#DDD1BE] text-[#574D44] hover:bg-[#ECE3D3]'
              }`}
            >
              All 47
            </button>
            {courses.rule_area_counts.map((b) => (
              <button
                key={b.area}
                type="button"
                onClick={() => setSelectedArea(b.area)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                  selectedArea === b.area
                    ? 'bg-[#1F4060] text-white'
                    : 'border border-[#DDD1BE] text-[#574D44] hover:bg-[#ECE3D3]'
                }`}
              >
                {b.area}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#DDD1BE] bg-[#FFFBF4] lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD1BE] px-5 py-4">
            <h2 className="text-sm font-semibold text-[#25201C]">
              Diagnostic Error Rules ({filteredRules.length})
            </h2>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#9B8F80]" />
              <label htmlFor="rule-search" className="sr-only">
                Search diagnostic rules
              </label>
              <input
                id="rule-search"
                type="text"
                value={ruleSearch}
                onChange={(e) => setRuleSearch(e.target.value)}
                placeholder="Filter by rule ID or title…"
                className="w-full rounded-lg border border-[#DDD1BE] bg-[#F7F1E5] py-1.5 pl-8 pr-3 text-xs text-[#25201C]"
              />
            </div>
          </div>

          <div className="max-h-[440px] overflow-y-auto divide-y divide-[#DDD1BE]">
            {filteredRules.map((rule) => {
              const primaryConceptId = rule.conceptIds[0] ?? 'form_validation';
              return (
                <div key={rule.id} className="px-5 py-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-medium text-[#25201C]">
                      <span className="mr-2 font-mono text-[#1F4060]">{rule.id}</span>
                      {rule.title}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[11px] text-[#766B5F]">
                        {rule.area} · {rule.severity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSendRuleToTutor(primaryConceptId, rule.id)}
                        className="whitespace-nowrap font-medium text-[#1F4060] hover:underline"
                      >
                        Send to LensCode →
                      </button>
                    </div>
                  </div>
                  <p className="mt-1 text-[#574D44]">{rule.description}</p>
                  <p className="mt-1 text-[11px] text-[#B5482D]">
                    Misconception hypothesis: {rule.misconceptionHypothesis}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#766B5F]">
                    Remediation: {rule.remediationHint}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
