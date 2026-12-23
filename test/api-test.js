// Tests of the server. The svm is fake: no training is run here. Needs a mongodb used only for the tests:
// MONGODB_URL=mongodb://127.0.0.1:27099/startx_test npm test
const assert = require('assert')
const { describe, it, before, after } = require('node:test')

if (!/test/.test(process.env.MONGODB_URL || '')) throw new Error('Set MONGODB_URL to a test database')
process.env.PORT = '0'

const svm = require('../app/svm')
let trained = []
let fail = false
svm.train = async function (samples, labels) {
    if (fail) throw new Error('fake error')
    trained.push({ samples, labels })
    return row => (row[0] > 0.1 ? 1 : 0)
}
const mongoose = require('mongoose')
const app = require('../server')

let base
const train = (headers, method) => fetch(base + '/api/nerds/file', { method: method || 'POST', headers })

describe('StartX', function () {
    before(async function () {
        await mongoose.connection.asPromise()
        await mongoose.connection.dropDatabase()
        if (!app.server.listening) await new Promise(r => app.server.once('listening', r))
        base = 'http://127.0.0.1:' + app.server.address().port
    })
    after(async function () {
        await mongoose.connection.dropDatabase()
        await mongoose.disconnect()
        app.server.close()
    })

    it('keeps the training closed without the secret', async function () {
        delete process.env.ADMIN_TOKEN
        assert.strictEqual((await train({ authorization: 'Bearer undefined' })).status, 503)
        process.env.ADMIN_TOKEN = 'a secret for the tests'
        assert.strictEqual((await train({})).status, 401)
        assert.strictEqual((await train({ authorization: 'Bearer wrong' })).status, 401)
        assert.strictEqual((await train({}, 'GET')).status, 404)
        assert.strictEqual(trained.length, 0)
    })

    it('trains once with the secret and saves one prediction per company', async function () {
        const headers = { authorization: 'Bearer ' + process.env.ADMIN_TOKEN }
        const answers = await Promise.all([train(headers), train(headers)])
        assert.deepStrictEqual(answers.map(a => a.status).sort(), [200, 409])
        assert.strictEqual((await train(headers)).status, 200)
        assert.strictEqual(trained[0].samples.length, 16)
        assert.ok(trained[0].samples.every(s => s.length === 5 && s.every(Number.isFinite)))
        const [nerds, geeks] = await (await fetch(base + '/api/nerds')).json()
        assert.strictEqual(geeks.length, 18)
        assert.strictEqual(nerds.length, 18)
        assert.ok(nerds.every(n => n.details === undefined))
        assert.strictEqual(geeks.find(g => g.company === 'RingCentral').prediction, 1)
    })

    it('answers 500 when the training fails, and can train again', async function () {
        const headers = { authorization: 'Bearer ' + process.env.ADMIN_TOKEN }
        fail = true
        assert.strictEqual((await train(headers)).status, 500)
        fail = false
        assert.strictEqual((await train(headers)).status, 200)
    })

    it('predicts with the real libsvm from a model written by hand', async function () {
        const SVM = await require('libsvm-js')
        const model = SVM.load(['svm_type c_svc', 'kernel_type rbf', 'gamma 1', 'nr_class 2', 'total_sv 2', 'rho 0',
            'label 0 1', 'nr_sv 1 1', 'SV', '1 1:0 2:0 ', '-1 1:1 2:1 ', ''].join('\n'))
        assert.strictEqual(model.predictOne([0.1, 0.1]), 0)
        assert.strictEqual(model.predictOne([0.9, 0.9]), 1)
    })

    it('normalizes, deals the folds and scores as expected', function () {
        const f = svm.scale([[1, 5], [3, 5]])
        assert.deepStrictEqual(f([1, 5]), [-1, 0])
        assert.deepStrictEqual(svm.deal([0, 0, 1, 1, 0]), [1, 2, 1, 2, 3])
        assert.strictEqual(svm.worst_fscore([0, 0], [0, 1]), 0)
        assert.strictEqual(svm.worst_fscore([0, 1], [0, 1]), 1)
    })
})
