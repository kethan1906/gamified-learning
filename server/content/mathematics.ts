import type { SubjectSource } from './types'

export const mathematics: SubjectSource = {
  id: 'mathematics', name: 'Mathematics', blurb: 'Equations, angles, change and chance.',
  chapters: [
    {
      id: 'quadratics', title: 'Quadratic equations',
      notes: [
        'The discriminant D = b² − 4ac tells you the roots: two real if D > 0, one repeated if D = 0, none real if D < 0.',
        'Sum and product of the roots come straight from the coefficients, without solving.',
        'Completing the square shows the vertex of the parabola and so its minimum or maximum.',
        'If a > 0 the parabola opens upwards and has a minimum. If a < 0 it has a maximum.',
      ],
      formulas: ['x = (−b ± √(b² − 4ac))/2a', 'α + β = −b/a', 'αβ = c/a'],
      questions: [
        ['easy', 'What is the sum of the roots of x² − 5x + 6 = 0?', '5', ['6', '−5', '1'], 'Sum = −b/a = 5. The roots are 2 and 3.'],
        ['easy', 'What is the discriminant of x² + 4x + 4 = 0?', '0', ['8', '16', '32'], 'D = 4² − 4 × 1 × 4 = 0, so there is one repeated root, x = −2.'],
        ['medium', 'What are the roots of 2x² − 7x + 3 = 0?', '3 and ½', ['−3 and −½', '3 and 2', '1 and 3'], '2x² − 7x + 3 = (2x − 1)(x − 3).'],
        ['medium', 'For which value of k does kx² + 4x + 1 = 0 have equal roots?', '4', ['2', '16', '1'], 'Set D = 16 − 4k = 0, which gives k = 4.'],
        ['hard', 'If α and β are the roots of x² − 3x + 1 = 0, what is α² + β²?', '7', ['9', '11', '8'], 'α² + β² = (α + β)² − 2αβ = 9 − 2 = 7.'],
        ['hard', 'What is the minimum value of x² − 6x + 13?', '4', ['13', '3', '−4'], 'x² − 6x + 13 = (x − 3)² + 4, which is smallest when x = 3.'],
      ],
    },
    {
      id: 'trigonometry', title: 'Trigonometry',
      notes: [
        'On the unit circle, the point at angle θ is (cos θ, sin θ).',
        'All identities follow from sin²θ + cos²θ = 1 and the addition formulas.',
        'Signs by quadrant: all positive, then sine, then tangent, then cosine.',
        'a sin x + b cos x is a single wave with amplitude √(a² + b²).',
      ],
      formulas: ['sin²θ + cos²θ = 1', 'sin(A + B) = sin A cos B + cos A sin B', 'sin 2θ = 2 sin θ cos θ'],
      questions: [
        ['easy', 'What is sin 30°?', '1/2', ['√3/2', '1/√2', '1'], 'In a 30-60-90 triangle the side opposite 30° is half the hypotenuse.'],
        ['easy', 'What is sin²θ + cos²θ for every θ?', '1', ['0', '2', 'tan²θ'], "It is Pythagoras' theorem on the unit circle."],
        ['medium', 'If tan θ = 3/4 and θ is acute, what is cos θ?', '4/5', ['3/5', '5/4', '4/3'], 'The triangle has sides 3, 4 and 5, so cos θ = adjacent/hypotenuse = 4/5.'],
        ['medium', 'What is the exact value of sin 75°?', '(√6 + √2)/4', ['(√6 − √2)/4', '(√3 + 1)/2', '√3/2'], 'sin(45° + 30°) = sin 45° cos 30° + cos 45° sin 30° = (√6 + √2)/4.'],
        ['hard', 'What is the maximum value of 3 sin x + 4 cos x?', '5', ['7', '4', '12'], 'The amplitude is √(3² + 4²) = 5.'],
        ['hard', 'If sin x = 3/5 and x is acute, what is sin 2x?', '24/25', ['6/5', '12/25', '7/25'], 'cos x = 4/5, so sin 2x = 2 × 3/5 × 4/5 = 24/25.'],
      ],
    },
    {
      id: 'calculus', title: 'Calculus',
      notes: [
        'The derivative is the slope of the tangent: the instantaneous rate of change.',
        'Chain rule: differentiate the outer function, then multiply by the derivative of the inner one.',
        'At a smooth maximum or minimum the derivative is zero. The second derivative tells you which it is.',
        'Integration reverses differentiation, and a definite integral gives signed area.',
      ],
      formulas: ['d/dx xⁿ = nxⁿ⁻¹', '∫xⁿ dx = xⁿ⁺¹/(n + 1) + C', '∫u dv = uv − ∫v du'],
      questions: [
        ['easy', 'What is the derivative of x³?', '3x²', ['x²', '3x', 'x⁴/4'], 'By the power rule, bring the 3 down and reduce the exponent by one.'],
        ['easy', 'What is ∫2x dx?', 'x² + C', ['2 + C', '2x² + C', 'x²/2 + C'], 'The derivative of x² is 2x. Always add the constant of integration.'],
        ['medium', 'What is the derivative of sin 3x?', '3 cos 3x', ['cos 3x', '−3 cos 3x', '3 sin 3x'], 'By the chain rule it is cos 3x times the derivative of 3x, which is 3.'],
        ['medium', 'What is the limit of (sin 5x)/x as x approaches 0?', '5', ['1', '0', '1/5'], 'Write it as 5 × (sin 5x)/(5x). The fraction tends to 1.'],
        ['hard', 'What is the integral of xeˣ from 0 to 1?', '1', ['e', 'e − 1', '0'], 'By parts, ∫xeˣ dx = (x − 1)eˣ. From 0 to 1 this is 0 − (−1) = 1.'],
        ['hard', 'What is the largest area of a rectangle with perimeter 20 cm?', '25 cm²', ['20 cm²', '100 cm²', '24 cm²'], 'With sides x and 10 − x the area x(10 − x) is greatest at x = 5, a square of area 25 cm².'],
      ],
    },
    {
      id: 'probability', title: 'Counting and probability',
      notes: [
        'Probability = favourable outcomes ÷ total outcomes, when all outcomes are equally likely.',
        'Order matters in permutations. It does not in combinations.',
        '"At least one" is usually easiest through the complement: 1 − P(none).',
        'For independent events multiply the probabilities. Without replacement, the second probability changes.',
      ],
      formulas: ['ⁿPᵣ = n!/(n − r)!', 'ⁿCᵣ = n!/(r!(n − r)!)', 'P(A or B) = P(A) + P(B) − P(A and B)'],
      questions: [
        ['easy', 'A fair coin is tossed once. What is the probability of heads?', '1/2', ['1/4', '1', '1/3'], 'One favourable outcome out of two equally likely ones.'],
        ['easy', 'What is the probability of rolling more than 4 on a fair die?', '1/3', ['1/2', '1/6', '2/3'], 'Only 5 and 6 qualify: 2/6 = 1/3.'],
        ['medium', 'Two fair dice are rolled. What is the probability that they add up to 7?', '1/6', ['1/12', '7/36', '1/7'], 'Six of the 36 outcomes add up to 7: (1,6), (2,5), (3,4) and their reverses.'],
        ['medium', 'In how many ways can the letters of LEVEL be arranged?', '30', ['120', '60', '20'], '5!/(2! × 2!) = 30, because L and E each appear twice.'],
        ['hard', 'A bag has 3 red and 2 blue balls. Two are drawn without replacement. What is the probability that both are red?', '3/10', ['9/25', '2/5', '3/5'], '3/5 × 2/4 = 6/20 = 3/10.'],
        ['hard', 'A fair coin is tossed 4 times. What is the probability of at least one head?', '15/16', ['1/2', '1/16', '7/8'], '1 − P(no heads) = 1 − (1/2)⁴ = 15/16.'],
      ],
    },
  ],
}
