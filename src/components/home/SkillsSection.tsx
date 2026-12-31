import type { IconType } from 'react-icons'
import {
  SiDjango,
  SiDotnet,
  SiExpo,
  SiFirebase,
  SiGit,
  SiJavascript,
  SiNextdotjs,
  SiNodedotjs,
  SiPostgresql,
  SiPython,
  SiReact,
  SiTailwindcss,
  SiThreedotjs,
  SiTypescript,
} from 'react-icons/si'
import { Reveal } from './Reveal'

const GROUPS: { title: string; items: { name: string; icon: IconType }[] }[] = [
  {
    title: 'Frontend',
    items: [
      { name: 'React', icon: SiReact },
      { name: 'Next.js', icon: SiNextdotjs },
      { name: 'TypeScript', icon: SiTypescript },
      { name: 'JavaScript', icon: SiJavascript },
      { name: 'Tailwind CSS', icon: SiTailwindcss },
      { name: 'Three.js', icon: SiThreedotjs },
    ],
  },
  {
    title: 'Backend',
    items: [
      { name: 'Python', icon: SiPython },
      { name: 'Django', icon: SiDjango },
      { name: 'Node.js', icon: SiNodedotjs },
      { name: '.NET and C#', icon: SiDotnet },
      { name: 'PostgreSQL', icon: SiPostgresql },
    ],
  },
  {
    title: 'Mobile and tools',
    items: [
      { name: 'React Native and Expo', icon: SiExpo },
      { name: 'Firebase', icon: SiFirebase },
      { name: 'Git', icon: SiGit },
    ],
  },
]

export function SkillsSection() {
  return (
    <section id="skills" className="pf-section pf-skills">
      <div className="pf-wrap">
        <Reveal className="pf-intro">
          <h2>Skills</h2>
          <p>The tools I reach for most. I pick what suits the project, not the other way round.</p>
        </Reveal>
        <div className="pf-groups">
          {GROUPS.map((group) => (
            <Reveal key={group.title} className="pf-group">
              <h3>{group.title}</h3>
              <ul>
                {group.items.map(({ name, icon: Icon }) => (
                  <li key={name}>
                    <Icon aria-hidden />
                    {name}
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
