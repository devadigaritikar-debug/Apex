import { categories } from './model'
export function suggest(input: string) {
  const tests = [
    /pothole|pot hole|road hole|ಗುಂಡಿ|गड्ढ/iu,
    /crack|ಬಿರುಕು|दरार/iu,
    /debris|rubble|rocks|ಮಣ್ಣು|मलबा/iu,
    /flood|waterlog|standing water|pooling|water collected|ನೀರು ನಿಂತ|जलभराव/iu,
    /sign|ಬೋರ್ಡ್|संकेत/iu,
    /waste|garbage|trash|litter|rubbish|ಕಸ|कचरा/iu,
    /leak|burst pipe|ಸೋರಿಕೆ|रिसाव/iu,
    /unfinished|incomplete|excavation|ಅಪೂರ್ಣ|अधूर/iu,
  ]
  return categories[tests.findIndex((re) => re.test(input))] || ''
}
