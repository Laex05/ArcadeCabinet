import { Quaternion } from "../Basic Types/Quaternion";
import { Vector3 } from "../Basic Types/Vector3";
import { Entity } from "../Entity/Entity";
import { ParticlesProperties } from "./Particles";


export const SpawnParticles = {
  atPos: spawnParticlesAtPos,
}


/**
 * Play particles effect at a pos
 * @param pos to play the particles
 * @param particleProperties to be played, if isOneShot is true, particles are destroyed after being played
 * @param isPlaying if true, starts playing, if false, you will have to call `entity.particles.play()`
 */
function spawnParticlesAtPos(pos: Vector3, particleProperties: Partial<ParticlesProperties>, isPlaying: boolean) {
  const particles = new Entity(pos, Quaternion.one, Vector3.one, undefined, 'Static');

  particles.particles.setParticlesProperties(particleProperties);

  if (isPlaying) {
    particles.particles.play();
  }

  return particles;
}


