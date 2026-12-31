import { toCaseStudies } from '@/components/haldoren/data'
import { Haldoren } from '@/components/haldoren/Haldoren'
import { AboutSection } from '@/components/home/AboutSection'
import { ContactSection } from '@/components/home/ContactSection'
import { HomeFooter } from '@/components/home/HomeFooter'
import { ProjectsSection } from '@/components/home/ProjectsSection'
import { SiteBar } from '@/components/home/SiteBar'
import { SkillsSection } from '@/components/home/SkillsSection'
import { getAllProjects } from '@/lib/projects'

/** Title and description come from the root layout metadata. */
export default async function HomePage() {
  const projects = await getAllProjects()

  return (
    <>
      <SiteBar />
      <main>
        <Haldoren cases={toCaseStudies(projects)} />
        <div className="pf">
          <AboutSection />
          <ProjectsSection projects={projects} />
          <SkillsSection />
          <ContactSection />
        </div>
      </main>
      <div className="pf">
        <HomeFooter />
      </div>
    </>
  )
}
