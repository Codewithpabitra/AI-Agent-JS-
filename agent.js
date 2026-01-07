const dotenv = require("dotenv");
dotenv.config();
const readline = require("node:readline/promises") // to take input from the user from terminal


const Groq = require("groq-sdk");
const expenseDB = [];
const incomeDB = [];

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

async function callAgent() {
    const rl = readline.createInterface({
        input : process.stdin,
        output : process.stdout
    })

  const messages = [
    {
      role: "system",
      content: `You are XMusk, a personal finance assistant. Your task is to assist user with their expenses, balances and financial planning.
      You have access to following tools :
      1. getTotalExpense({from , to}):string // Get total expense for a time period 
      2. addExpense({name , amount }):string // add new expense to the expense database.
      3. addIncome({name , amount }):string // add new income to income database 
      4. getMoneyBalance():string // Get remaining money balance from database.
      current datetime : ${new Date().toUTCString()}
            `,
    },
  ];

  

  // this is for user prompt loop 
  while(true) {
    const question = await rl.question("USER : ")

    if(question === 'bye') {
        rl.close();
        return;
    }

    messages.push({
        role: "user",
        content: question
    });

    // this is for agent 
      while (true) {
    const chat = await groq.chat.completions.create({
      messages: messages,
      model: "llama-3.3-70b-versatile",
      tool_choice: "auto",
      tools: [
        {
          type: "function",
          function: {
            name: "getTotalExpense",
            description: "Get total expense from date to date.",
            parameters: {
              type: "object",
              properties: {
                from: {
                  type: "string",
                  description: "From date to get the expense.",
                },
                to: {
                  type: "string",
                  description: "to date to get the expense.",
                },
              },
              required: ["from", "to"],
            },
          },
        },
        {
          type: "function",
          function: {
            name: "addExpense",
            description: "Add new expense entry to the expense database.",
            parameters: {
              type: "object",
              properties: {
                name: {
                  type: "string",
                  description: "name of the expense. e.g., Bought add iphone",
                },
                amount: {
                  type: "number",
                  description: "Amount of the expense.",
                },
              },
              required: ["name", "amount"],
            },
          },
        },
        {
          type: "function",
          function: {
            name: "addIncome",
            description: "Add new income entry to income database ",
            parameters: {
              type: "object",
              properties: {
                name: {
                  type: "string",
                  description: "name of the income. e.g., Got salary ",
                },
                amount: {
                  type: "number",
                  description: "Amount of the income.",
                },
              },
              required: ["name", "amount"],
            },
          },
        },
        {
          type: "function",
          function: {
            name: "getMoneyBalance",
            description: "Get remaining money balance from database.",
          },
        },
      ],
    });

    messages.push(chat.choices[0].message);

    const toolCalls = chat.choices[0].message.tool_calls;
    // if tool call is not present
    if (!toolCalls) {
      console.log(`Assistant : ${chat.choices[0].message.content}`);
      break;
    }

    // tool call is present
    // can have multiple tool call that's why using for loop
    for (const tool of toolCalls) {
      const functionName = tool.function.name;
      const functionArgs = tool.function.arguments;

      let result = "";
      if (functionName === "getTotalExpense") {
        result = getTotalExpense(JSON.parse(functionArgs));
      }else if(functionName === "addExpense") {
        result = addExpense(JSON.parse(functionArgs));
      }else if(functionName === "addIncome") {
        result = addIncome(JSON.parse(functionArgs))
      }else if(functionName === "getMoneyBalance") {
        result = getMoneyBalance(JSON.parse(functionArgs));
      }

      messages.push({
        role: "tool",
        content: result,
        tool_call_id: tool.id,
      });

      // send the result to the LLM again (to maintain the context) for final output
     

    //   console.log("AI Response🤖 : ", chat.choices[0].message.content);
    }

    // console.log("==========================================");
    // console.log("MESSAGES : ", messages);
    // console.log("DB", expenseDB);
  }
  }
}

// call the agent
callAgent();

// get total expense
function getTotalExpense({ from, to }) {
//   console.log("Calling get total expense tool");

  // in reality we call DB here
  const expense = expenseDB.reduce((acc, item) => {
    return acc + item.amount
  }, 0)
  return `${expense} INR`;
}


function addExpense({ name , amount }) {
    // console.log(`Adding ${amount} to expenseDB for ${name} `)
    expenseDB.push({ name , amount })
    return 'added to the DB';
}

function addIncome({ name , amount }) {
    incomeDB.push({name , amount });
    return "Added to the income database."
}

function getMoneyBalance() {
    const totalIncome = incomeDB.reduce((acc , item) => acc + item.amount , 0)
    const totalExpense = expenseDB.reduce((acc , item) => acc + item.amount , 0)

    return `${totalIncome - totalExpense} INR`
}
