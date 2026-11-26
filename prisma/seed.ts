// Seed: category "Geografia" with 40 questions (PLAN section 4).
// Run with `npm run db:seed`. Safe to run twice: questions are added only to an empty category.
import { prisma } from "../src/lib/db";

// [question, correct answer, wrong answer, wrong answer, wrong answer]
const questions: [string, string, string, string, string][] = [
  // capitals
  ["Jaka jest stolica Francji?", "Paryż", "Lyon", "Marsylia", "Nicea"],
  ["Jaka jest stolica Australii?", "Canberra", "Sydney", "Melbourne", "Perth"],
  ["Jaka jest stolica Kanady?", "Ottawa", "Toronto", "Montreal", "Vancouver"],
  ["Jaka jest stolica Japonii?", "Tokio", "Osaka", "Kioto", "Jokohama"],
  ["Jaka jest stolica Brazylii?", "Brasília", "Rio de Janeiro", "São Paulo", "Salvador"],
  ["Jaka jest stolica Turcji?", "Ankara", "Stambuł", "Izmir", "Antalya"],
  ["Jaka jest stolica Hiszpanii?", "Madryt", "Barcelona", "Sewilla", "Walencja"],
  ["Jaka jest stolica Norwegii?", "Oslo", "Bergen", "Sztokholm", "Kopenhaga"],
  ["Jaka jest stolica Egiptu?", "Kair", "Aleksandria", "Giza", "Luksor"],
  ["Jaka jest stolica Argentyny?", "Buenos Aires", "Córdoba", "Rosario", "Mendoza"],
  // rivers and lakes
  ["Która rzeka jest najdłuższa w Europie?", "Wołga", "Dunaj", "Ren", "Dniepr"],
  ["Nad jaką rzeką leży Londyn?", "Tamiza", "Sekwana", "Severn", "Tyne"],
  ["Nad jaką rzeką leży Paryż?", "Sekwana", "Loara", "Rodan", "Garonna"],
  ["Które jezioro jest najgłębsze na świecie?", "Bajkał", "Tanganika", "Jezioro Wiktorii", "Jezioro Górne"],
  ["Które jezioro jest największe w Afryce?", "Jezioro Wiktorii", "Tanganika", "Malawi", "Czad"],
  ["Do jakiego morza uchodzi Wisła?", "Bałtyckiego", "Północnego", "Czarnego", "Śródziemnego"],
  ["Która rzeka jest najdłuższa w Ameryce Południowej?", "Amazonka", "Parana", "Orinoko", "Magdalena"],
  ["Które jezioro leży na granicy Peru i Boliwii?", "Titicaca", "Maracaibo", "Poopó", "Nikaragua"],
  // mountains
  ["Jaki jest najwyższy szczyt świata?", "Mount Everest", "K2", "Kanczendzonga", "Lhotse"],
  ["Jaki jest najwyższy szczyt Afryki?", "Kilimandżaro", "Mount Kenya", "Ruwenzori", "Ras Daszan"],
  ["Jaki jest najwyższy szczyt Alp?", "Mont Blanc", "Matterhorn", "Monte Rosa", "Großglockner"],
  ["Jaki jest najwyższy szczyt Ameryki Południowej?", "Aconcagua", "Chimborazo", "Huascarán", "Ojos del Salado"],
  ["Które góry tradycyjnie oddzielają Europę od Azji?", "Ural", "Karpaty", "Ałtaj", "Alpy"],
  ["Jaki jest najwyższy szczyt całych Tatr?", "Gerlach", "Rysy", "Łomnica", "Krywań"],
  ["W jakich górach leży Śnieżka?", "Karkonosze", "Tatry", "Bieszczady", "Góry Stołowe"],
  // continents and countries
  ["Które państwo ma największą powierzchnię?", "Rosja", "Kanada", "Chiny", "Stany Zjednoczone"],
  ["Na jakim kontynencie leży Kenia?", "Afryka", "Azja", "Ameryka Południowa", "Australia"],
  ["Które państwo jest najmniejsze na świecie?", "Watykan", "Monako", "San Marino", "Liechtenstein"],
  ["Który kontynent ma najwięcej mieszkańców?", "Azja", "Afryka", "Europa", "Ameryka Północna"],
  ["Ile kontynentów wyróżnia się najczęściej?", "7", "5", "6", "8"],
  ["Które państwo ma najwięcej mieszkańców?", "Indie", "Chiny", "Stany Zjednoczone", "Indonezja"],
  ["Z jakim państwem graniczy Portugalia?", "Hiszpania", "Francja", "Włochy", "Maroko"],
  ["Która wyspa jest największa na świecie?", "Grenlandia", "Nowa Gwinea", "Borneo", "Madagaskar"],
  // Poland
  ["Która rzeka jest najdłuższa w Polsce?", "Wisła", "Odra", "Warta", "Bug"],
  ["Jaki jest najwyższy szczyt Polski?", "Rysy", "Śnieżka", "Babia Góra", "Giewont"],
  ["Które jezioro jest największe w Polsce?", "Śniardwy", "Mamry", "Hańcza", "Gopło"],
  ["Które jezioro jest najgłębsze w Polsce?", "Hańcza", "Śniardwy", "Drawsko", "Wigry"],
  ["Ile województw ma Polska?", "16", "14", "18", "49"],
  ["Z iloma państwami graniczy Polska?", "7", "6", "5", "8"],
  ["Jaka jest stolica województwa podlaskiego?", "Białystok", "Suwałki", "Łomża", "Olsztyn"],
];

const keys = ["A", "B", "C", "D"] as const;

async function main() {
  const category = await prisma.category.upsert({
    where: { name: "Geografia" },
    update: {},
    create: { name: "Geografia" },
  });

  const existing = await prisma.question.count({ where: { categoryId: category.id } });
  if (existing > 0) {
    console.log(`Seed: "Geografia" already has ${existing} questions, skipping.`);
    return;
  }

  await prisma.question.createMany({
    data: questions.map(([text, correct, ...wrong], i) => {
      // put the correct answer at A, B, C, D in turn, so each key is correct 10 times
      const correctIndex = i % 4;
      const answers = [...wrong];
      answers.splice(correctIndex, 0, correct);
      return {
        text,
        answerA: answers[0],
        answerB: answers[1],
        answerC: answers[2],
        answerD: answers[3],
        correctAnswer: keys[correctIndex],
        categoryId: category.id,
      };
    }),
  });
  console.log(`Seed: added ${questions.length} questions to "Geografia".`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
