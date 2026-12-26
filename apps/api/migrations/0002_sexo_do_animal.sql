-- PetLembra — 0002: sexo do animal
-- O contrato compartilhado (AnimalSchema) já prevê `sexo`, mas a tabela
-- `animais` da migração 0001 não tinha a coluna. Valores: macho, femea ou
-- indefinido (a validação fica no schema Zod; aqui a coluna é livre e nula).
ALTER TABLE animais ADD COLUMN sexo TEXT;
