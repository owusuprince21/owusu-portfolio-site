import type { Project } from '@/lib/api'
import { Reveal } from './Reveal'

function ProjectCard({ project }: { project: Project }) {
  const year = new Date(project.created_at).getUTCFullYear()
  const body = (
    <>
      <div className="pf-shot">
        {project.image_url ? (
          <img src={project.image_url} alt={`${project.title} homepage`} loading="lazy" decoding="async" />
        ) : null}
      </div>
      <div className="pf-ticket">
        <div className="pf-ticket-head">
          <h3>{project.title}</h3>
          <span>{year}</span>
        </div>
        <p>{project.excerpt}</p>
        <div className="pf-ticket-foot">
          <span>{project.tags.map((tag) => tag.name).join(', ')}</span>
          {project.demo_url ? <b>Visit site</b> : null}
        </div>
      </div>
    </>
  )

  return project.demo_url ? (
    <a className="pf-card" href={project.demo_url} target="_blank" rel="noopener noreferrer">
      {body}
    </a>
  ) : (
    <article className="pf-card">{body}</article>
  )
}

export function ProjectsSection({ projects }: { projects: Project[] }) {
  if (projects.length === 0) return null

  return (
    <section id="projects" className="pf-section pf-projects">
      <div className="pf-wrap">
        <Reveal className="pf-intro">
          <h2>Projects</h2>
          <p>Stores, event platforms and property sites I have built. Most of them are live, so open one and look around.</p>
        </Reveal>
        <div className="pf-grid">
          {projects.map((project, i) => (
            <Reveal key={project.id} delay={(i % 2) * 0.08}>
              <ProjectCard project={project} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
