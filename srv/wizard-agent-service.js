'use strict';

const cds = require('@sap/cds');

module.exports = class WizardAgentService extends cds.ApplicationService {
  async init() {
    const wizard = await cds.connect.to('WizardService');

    this.on('weicheAnlegen', async req => {
      const { ds100, switchNumber } = req.data;
      return wizard.send('createSession', { ds100, switchNumber, basicForm: 'EWR' });
    });

    this.on('naechsteFrage', async req => {
      const { sessionId } = req.data;
      const question = await wizard.send('getNextQuestion', { sessionId });
      return { question };
    });

    this.on('angabeBeantworten', async req => {
      const { sessionId, questionId, answer } = req.data;
      const result = await wizard.send('submitAnswer', {
        sessionId,
        questionId,
        answer,
        source: 'human-confirmed',
      });
      return { nextQuestion: result.nextQuestion, tpPreview: result.tpPreview };
    });

    this.on('vorschau', async req => {
      const { sessionId } = req.data;
      const tpPreview = await wizard.send('getTPPreview', { sessionId });
      return { tpPreview };
    });

    this.on('einreichen', async req => {
      const { sessionId } = req.data;
      return wizard.send('submitSession', { sessionId });
    });

    return super.init();
  }
};
