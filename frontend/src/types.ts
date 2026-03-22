export type FiringMode = 'FIRE_MULTIPLE' | 'FIRE_ONCE' | 'SLEEP'

export type DayOfWeek =
  | 'MONDAY'
  | 'TUESDAY'
  | 'WEDNESDAY'
  | 'THURSDAY'
  | 'FRIDAY'
  | 'SATURDAY'
  | 'SUNDAY'

export type TriggerType =
  | 'TIME'
  | 'DAY_OF_WEEK'
  | 'DAY_OF_MONTH'
  | 'DAY_OF_YEAR'
  | 'FILE_SIZE'
  | 'FILE_IN_DIRECTORY'

export type Trigger =
  | { type: 'TIME'; time: string }
  | { type: 'DAY_OF_WEEK'; dayOfWeek: DayOfWeek }
  | { type: 'DAY_OF_MONTH'; day: number }
  | { type: 'DAY_OF_YEAR'; date: string }
  | { type: 'FILE_SIZE'; filePath: string; thresholdKb: number }
  | { type: 'FILE_IN_DIRECTORY'; directoryPath: string; fileName: string }

export type FileOperation = 'COPY' | 'MOVE' | 'REMOVE'

export type ActionType =
  | 'MESSAGE'
  | 'AUDIO'
  | 'FILE'
  | 'FILE_APPEND'
  | 'EXECUTE_PROGRAM'
  | 'COMPOSITE'

export type Action =
  | { type: 'MESSAGE'; message: string }
  | { type: 'AUDIO'; filePath: string }
  | { type: 'FILE'; sourcePath: string; destinationPath: string; operation: FileOperation }
  | { type: 'FILE_APPEND'; filePath: string; content: string }
  | { type: 'EXECUTE_PROGRAM'; programPath: string; args: string[] }
  | { type: 'COMPOSITE'; actions: Action[] }

export type Rule = {
  id: string
  name: string
  trigger: Trigger
  action: Action
  active: boolean
  firingMode: FiringMode
  sleepMinutes: number
  lastFiredAt: string | null
}

export type RulePayload = Omit<Rule, 'id' | 'lastFiredAt'>
