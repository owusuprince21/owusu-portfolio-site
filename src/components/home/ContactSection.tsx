import { ContactForm } from './ContactForm'
import { Reveal } from './Reveal'

export function ContactSection() {
  return (
    <section id="contact" className="pf-section pf-contact">
      <div className="pf-wrap pf-contact-grid">
        <Reveal className="pf-intro">
          <h2>Let us build something</h2>
          <p>Tell me what you are working on, and I will get back to you by email.</p>
          <dl>
            <div>
              <dt>Email</dt>
              <dd>
                <a href="mailto:powusu050@gmail.com">powusu050@gmail.com</a>
              </dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>
                <a href="tel:+233547273952">+233 54 727 3952</a>
              </dd>
            </div>
            <div>
              <dt>Location</dt>
              <dd>Accra, Ghana</dd>
            </div>
          </dl>
        </Reveal>
        <Reveal delay={0.08}>
          <ContactForm />
        </Reveal>
      </div>
    </section>
  )
}
