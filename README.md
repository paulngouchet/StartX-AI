# StartX AI

Predicting if a startup will get acquired or an IPO using machine learning specifically SVM.

It is a web app: the server trains the SVM on the companies of a csv file, and the pages show the prediction of each company.

## What is in the folder
| Path | What |
|---|---|
| `server.js` | the server |
| `app/routes.js` | reads the companies, prepares the data, the API |
| `app/svm.js` | training of the SVM |
| `file4.csv` | the companies, 21 lines |
| `public/` | the pages in AngularJS |
| `test/` | tests with a fake SVM |

## Install and run
Node.js 20.19 or newer, and MongoDB.
```
npm install
npx bower install
cp .env.example .env
node --env-file=.env server.js
```
Then http://localhost:8080.

| Variable | For |
|---|---|
| `ADMIN_TOKEN` | secret to start a training, a long random text. Without it the training is closed |
| `MONGODB_URL` | `mongodb://localhost:27017/startup` when empty |
| `PORT` | 8080 when empty |

The pages are empty until the first training. It answers `done` at the end:
```
curl -X POST -H "Authorization: Bearer YOUR_ADMIN_TOKEN" http://localhost:8080/api/nerds/file
```
The real training was not run with this version, only the tests with a fake SVM.

## Tests
They empty the database, so give them one that is used only for this:
```
MONGODB_URL=mongodb://localhost:27017/startx_test npm test
```

## How it works
Five numbers describe a company: the Mattermark score, the employees, the visitors of the website, the total funding, and B2B or not. Each one is divided by the biggest value of the data. The SVM learns on the companies that had an exit (IPO or acquired) and gives one of the two for the others.

## Known limits
- 21 lines are very few, the predictions are only a demo.
- The SVM knows only IPO and acquired, it never says that there will be no exit.
- AngularJS is not maintained anymore, 1.8.3 is the last version.

## State
Demo of 2019, not in use.
