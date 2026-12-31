
export default function DashboardCard({
  title,
  value,
  note,
  icon: Icon,
}) {
  return (
    <div className="rounded-2xl border border-[#E5E0D6] bg-white/70 p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-[#171A18]/5 sm:p-6">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-[#77776F]">{title}</p>
          <h3 className="mt-3 text-2xl font-medium tracking-tight text-[#171A18]">
            {value}
          </h3>
        </div>

        <div className="rounded-xl bg-[#343B35] p-3 text-[#D6BE9E]">
          {Icon && <Icon size={20} strokeWidth={1.6} />}
        </div>
      </div>

      {note && (
        <p className="mt-4 text-xs text-[#8B887F]">{note}</p>
      )}
    </div>
  )
}
