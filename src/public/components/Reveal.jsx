import useReveal from '../hooks/useReveal'

export default function Reveal({
  as: Tag = 'div',
  className = '',
  delay = 0,
  children,
}) {
  const [ref, visible] = useReveal()

  return (
    <Tag
      ref={ref}
      className={`vk-reveal ${visible ? 'is-visible' : ''} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </Tag>
  )
}
