import { z } from 'zod'
import { DataSchema, IdSchema, PorteSchema, SexoAnimalSchema } from '../comuns'
import { CicloSchema } from './ciclos'
import { EventoSchema } from './eventos'
import { TutorSchema } from './tutores'

export const AnimalSchema = z.object({
  id: IdSchema,
  lojaId: IdSchema,
  tutorId: IdSchema,
  nome: z.string().min(1, { message: 'Informe o nome do animal.' }),
  especie: z.string().min(1, { message: 'Espécie inválida.' }).optional(),
  raca: z.string().min(1, { message: 'Raça inválida.' }).optional(),
  porte: PorteSchema.optional(),
  nascimento: DataSchema.optional(),
  sexo: SexoAnimalSchema.optional()
})
export type Animal = z.infer<typeof AnimalSchema>

export const CriarAnimalSchema = z.object({
  tutorId: IdSchema,
  nome: z.string().min(1, { message: 'Informe o nome do animal.' }),
  especie: z.string().min(1, { message: 'Espécie inválida.' }).optional(),
  raca: z.string().min(1, { message: 'Raça inválida.' }).optional(),
  porte: PorteSchema.optional(),
  nascimento: DataSchema.optional(),
  sexo: SexoAnimalSchema.optional()
})
export type CriarAnimal = z.infer<typeof CriarAnimalSchema>

export const AtualizarAnimalSchema = z.object({
  nome: z.string().min(1, { message: 'Informe o nome do animal.' }).optional(),
  especie: z.string().min(1, { message: 'Espécie inválida.' }).optional(),
  raca: z.string().min(1, { message: 'Raça inválida.' }).optional(),
  porte: PorteSchema.optional(),
  nascimento: DataSchema.optional(),
  sexo: SexoAnimalSchema.optional()
})
export type AtualizarAnimal = z.infer<typeof AtualizarAnimalSchema>

/** Ficha do animal: dados, tutor, plaquetas por produto e linha do tempo. */
export const FichaAnimalSchema = z.object({
  animal: AnimalSchema,
  tutor: TutorSchema,
  plaquetas: z.array(CicloSchema),
  linhaDoTempo: z.array(EventoSchema)
})
export type FichaAnimal = z.infer<typeof FichaAnimalSchema>

/** Listagem de animais, opcionalmente restrita a um tutor. */
export const ListarAnimaisSchema = z.object({
  tutorId: IdSchema.optional()
})
export type ListarAnimais = z.infer<typeof ListarAnimaisSchema>
