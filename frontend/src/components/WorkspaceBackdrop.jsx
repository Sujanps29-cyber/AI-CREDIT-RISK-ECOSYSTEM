import ParticleFieldBackdrop from './ParticleFieldBackdrop'

export default function WorkspaceBackdrop() {
  return (
    <>
      <ParticleFieldBackdrop intensity={0.72} fixedStage={0} />
      <div className="kw-backdrop" aria-hidden="true">
        <div className="kw-grid" />
      </div>
    </>
  )
}
