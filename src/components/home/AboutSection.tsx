import { SERVICES } from './content'
import { Reveal } from './Reveal'

export function AboutSection() {
  return (
    <section id="about" className="pf-section pf-about">
      <div className="pf-wrap">
        <Reveal className="pf-intro">
          <h2>What I do</h2>
          <p>
            I am Prince, a full stack software developer. I design, build and ship web and mobile
            products with React, Next.js and Django.
          </p>
        </Reveal>
        <ul className="pf-services">
          {SERVICES.map((service, i) => (
            <li key={service.title}>
              <Reveal delay={(i % 2) * 0.08}>
                <h3>{service.title}</h3>
                <p>{service.text}</p>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
