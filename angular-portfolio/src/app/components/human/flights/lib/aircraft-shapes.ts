export type Winglet = 'fence' | 'shark' | 'split' | 'rake' | 'curl' | 'none';

/** Metres: length, body depth, fin height, engine diameter, near-side engines, wheels per main leg, winglet. */
export type Shape = [number, number, number, number, number, number, Winglet];

export const SHAPE: Record<string, Shape> = {
  'Airbus A320': [37.6, 4.1, 6, 2.1, 1, 1, 'fence'],
  'Airbus A320neo': [37.6, 4.1, 6, 2.5, 1, 1, 'shark'],
  'Airbus A321': [44.5, 4.1, 6, 2.1, 1, 1, 'shark'],
  'Airbus A321neo': [44.5, 4.1, 6, 2.5, 1, 1, 'shark'],
  'Boeing 737-800': [39.5, 4, 6.9, 2.1, 1, 1, 'shark'],
  'Boeing 737 MAX 8': [39.5, 4, 6.9, 2.3, 1, 1, 'split'],
  'Boeing 787-8': [56.7, 5.95, 8.9, 3.4, 1, 2, 'rake'],
  'Boeing 787-9': [62.8, 5.95, 8.9, 3.4, 1, 2, 'rake'],
  'Boeing 777-300ER': [73.9, 6.2, 9.6, 3.9, 1, 3, 'rake'],
  'Airbus A350-900': [66.8, 6.1, 8.9, 3.6, 1, 2, 'curl'],
  'Airbus A330-300': [63.7, 5.64, 8.6, 3.1, 1, 2, 'shark'],
  'Airbus A340-300': [63.7, 5.64, 8.6, 2.4, 2, 2, 'shark'],
  'Bombardier Dash 8-400': [32.8, 2.8, 4.3, 0, 0, 1, 'none']
};
