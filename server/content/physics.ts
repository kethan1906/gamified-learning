import type { SubjectSource } from './types'

export const physics: SubjectSource = {
  id: 'physics', name: 'Physics', blurb: 'Forces, circuits and light.',
  chapters: [
    {
      id: 'motion', title: 'Motion in a straight line',
      notes: [
        'Displacement is the change in position and has a direction. Distance is the length of the path and does not.',
        'The slope of a position-time graph is velocity. The slope of a velocity-time graph is acceleration.',
        'The area under a velocity-time graph is displacement.',
        'The equations of motion hold only when the acceleration is constant. Free fall is the common case, with a = g downwards.',
      ],
      formulas: ['v = u + at', 's = ut + ½at²', 'v² = u² + 2as'],
      questions: [
        ['easy', 'What is the SI unit of acceleration?', 'm/s²', ['m/s', 'm²/s', 'km/h'], 'Acceleration is change in velocity (m/s) per second, so its unit is m/s².'],
        ['easy', 'What does the slope of a velocity-time graph give?', 'Acceleration', ['Displacement', 'Distance', 'Speed'], 'Slope is change in velocity divided by change in time, which is acceleration. The area under the graph is displacement.'],
        ['medium', 'A car starts from rest and accelerates at 2 m/s² for 5 s. How far does it travel?', '25 m', ['10 m', '20 m', '50 m'], 's = ut + ½at² = 0 + ½ × 2 × 5² = 25 m.'],
        ['medium', 'A ball is thrown straight up at 20 m/s. Taking g = 10 m/s², what height does it reach?', '20 m', ['10 m', '40 m', '2 m'], 'At the top v = 0, so h = u²/2g = 400/20 = 20 m.'],
        ['hard', 'A body falls freely from rest. What is the ratio of the distances covered in the 1st, 2nd and 3rd seconds?', '1 : 3 : 5', ['1 : 2 : 3', '1 : 4 : 9', '1 : 1 : 1'], 'Total distances after 1, 2 and 3 s are in the ratio 1 : 4 : 9, so the distances in each separate second are 1, 3 and 5.'],
        ['hard', 'A car covers the first half of a distance at 40 km/h and the second half at 60 km/h. What is its average speed?', '48 km/h', ['50 km/h', '52 km/h', '45 km/h'], 'For equal distances the average speed is 2v₁v₂/(v₁ + v₂) = 2 × 40 × 60/100 = 48 km/h.'],
      ],
    },
    {
      id: 'laws-of-motion', title: 'Laws of motion',
      notes: [
        'First law: a body keeps its state of rest or uniform motion unless a net external force acts on it.',
        'Second law: net force equals the rate of change of momentum. For constant mass this is F = ma.',
        'Third law: forces come in pairs, equal and opposite, acting on two different bodies.',
        'Static friction adjusts itself up to a maximum of μN. Beyond that the body slides.',
      ],
      formulas: ['F = ma', 'p = mv', 'f(max) = μN'],
      questions: [
        ['easy', "Newton's first law is also known as the law of...", 'inertia', ['momentum', 'action and reaction', 'gravitation'], 'It describes inertia: the tendency of a body to resist a change in its state of motion.'],
        ['easy', 'A net force of 10 N acts on a 2 kg mass. What is its acceleration?', '5 m/s²', ['20 m/s²', '0.2 m/s²', '12 m/s²'], 'a = F/m = 10/2 = 5 m/s².'],
        ['medium', 'A 60 kg person stands in a lift accelerating upwards at 2 m/s². With g = 10 m/s², what does a scale under them read?', '720 N', ['600 N', '480 N', '120 N'], 'N − mg = ma, so N = 60 × (10 + 2) = 720 N.'],
        ['medium', 'Which principle explains how a rocket moves forward?', 'Conservation of momentum', ["Archimedes' principle", "Bernoulli's principle", "Pascal's law"], 'Exhaust gas carries momentum backwards, so the rocket gains equal momentum forwards.'],
        ['hard', 'A block just begins to slide when an incline is raised to 30°. What is the coefficient of static friction?', '0.58', ['0.50', '0.87', '1.73'], 'At the point of sliding μ = tan θ = tan 30° ≈ 0.58.'],
        ['hard', 'Masses of 3 kg and 2 kg hang over a frictionless pulley. With g = 10 m/s², what is their acceleration?', '2 m/s²', ['10 m/s²', '5 m/s²', '1 m/s²'], 'a = (m₁ − m₂)g/(m₁ + m₂) = 1 × 10/5 = 2 m/s².'],
      ],
    },
    {
      id: 'current-electricity', title: 'Current electricity',
      notes: [
        "Ohm's law: at constant temperature the current through a conductor is proportional to the voltage across it.",
        'Resistance of a wire is proportional to its length and inversely proportional to its cross-section area.',
        'Resistors in series carry the same current. Resistors in parallel share the same voltage.',
        'A real cell has internal resistance r, so its terminal voltage falls below its emf when it drives a current.',
      ],
      formulas: ['V = IR', 'R = ρL/A', 'P = VI = I²R', 'V = E − Ir'],
      questions: [
        ['easy', 'What is the SI unit of electrical resistance?', 'Ohm', ['Volt', 'Ampere', 'Watt'], 'One ohm is one volt per ampere.'],
        ['easy', 'A 12 V battery is connected across a 4 Ω resistor. What current flows?', '3 A', ['48 A', '8 A', '0.33 A'], 'I = V/R = 12/4 = 3 A.'],
        ['medium', 'What is the equivalent resistance of 3 Ω and 6 Ω in parallel?', '2 Ω', ['9 Ω', '4.5 Ω', '0.5 Ω'], 'R = (3 × 6)/(3 + 6) = 2 Ω. A parallel combination is always smaller than its smallest resistor.'],
        ['medium', 'How much energy does a 60 W bulb use in 5 hours?', '0.3 kWh', ['300 kWh', '3 kWh', '12 kWh'], '60 W × 5 h = 300 Wh = 0.3 kWh.'],
        ['hard', 'A wire of resistance R is stretched to twice its length. What is its new resistance?', '4R', ['2R', 'R/2', 'R'], 'The volume is fixed, so doubling the length halves the area. R = ρL/A becomes 2 × 2 = 4 times larger.'],
        ['hard', 'A cell of emf 2 V and internal resistance 0.5 Ω drives a 3.5 Ω resistor. What is the terminal voltage?', '1.75 V', ['2 V', '1.5 V', '0.25 V'], 'I = 2/(3.5 + 0.5) = 0.5 A, so V = E − Ir = 2 − 0.25 = 1.75 V.'],
      ],
    },
    {
      id: 'ray-optics', title: 'Ray optics',
      notes: [
        'A ray reflects at the same angle at which it arrives, measured from the normal.',
        'Light bends towards the normal when it enters a denser medium, because it slows down.',
        'Total internal reflection needs two things: light going from a denser to a rarer medium, and an angle above the critical angle.',
        'With the usual sign convention, a convex lens has a positive focal length and positive power.',
      ],
      formulas: ['n = c/v', '1/v − 1/u = 1/f', 'P = 1/f (f in metres)', 'sin C = 1/n'],
      questions: [
        ['easy', 'What kind of image does a plane mirror form of a real object?', 'Virtual and erect', ['Real and inverted', 'Real and erect', 'Virtual and inverted'], 'The reflected rays only appear to meet behind the mirror, so the image is virtual. It is upright and the same size as the object.'],
        ['easy', 'A concave mirror has a radius of curvature of 20 cm. What is its focal length?', '10 cm', ['20 cm', '40 cm', '5 cm'], 'The focal length of a spherical mirror is half its radius of curvature.'],
        ['medium', 'What is the speed of light in glass of refractive index 1.5?', '2 × 10⁸ m/s', ['3 × 10⁸ m/s', '4.5 × 10⁸ m/s', '1.5 × 10⁸ m/s'], 'v = c/n = 3 × 10⁸/1.5 = 2 × 10⁸ m/s.'],
        ['medium', 'What is the power of a convex lens of focal length 50 cm?', '+2 D', ['+0.5 D', '+50 D', '−2 D'], 'P = 1/f = 1/0.5 m = +2 dioptres.'],
        ['hard', 'What is the critical angle for a medium of refractive index 2 in air?', '30°', ['45°', '60°', '90°'], 'sin C = 1/n = 0.5, so C = 30°.'],
        ['hard', 'An object is 30 cm from a convex lens of focal length 20 cm. Where is the image?', '60 cm on the other side', ['12 cm on the other side', '60 cm on the same side', '50 cm on the other side'], '1/v = 1/f + 1/u = 1/20 − 1/30 = 1/60, so v = +60 cm, on the far side of the lens.'],
      ],
    },
  ],
}
