const {
    When,
    Then,
    BeforeAll,
    AfterAll,
    setDefaultTimeout
  } = require('@cucumber/cucumber');
  
  const {
    Builder,
    By,
    until,
    Select
  } = require('selenium-webdriver');
  
  const firefox = require('selenium-webdriver/firefox');
  const assert = require('assert');
  
  const BASE_URL = 'http://127.0.0.1:8080';
  
  let driver;
  
  setDefaultTimeout(180 * 1000);
  
  BeforeAll(async function () {
    const options = new firefox.Options();
    options.addArguments('-headless');
  
    driver = await new Builder()
      .forBrowser('firefox')
      .setFirefoxOptions(options)
      .setCapability('pageLoadStrategy', 'none')
      .build();
  });
  
  AfterAll(async function () {
    if (driver) {
      await driver.quit();
    }
  });
  
  /**
   * Obtiene un campo del formulario por su ID.
   */
  async function getField(fieldName) {
    const elementId =
      'product_' + fieldName.toLowerCase().replace(/ /g, '_');
  
    return driver.wait(
      until.elementLocated(By.id(elementId)),
      15000
    );
  }
  
  /**
   * Obtiene un botón por el texto utilizado en Gherkin.
   */
  async function getButton(buttonText) {
    const buttonId = buttonText.toLowerCase() + '-btn';
  
    return driver.wait(
      until.elementLocated(By.id(buttonId)),
      15000
    );
  }
  
  /**
   * Abre una página y espera a que el formulario esté disponible.
   */
  When('I visit the {string}', async function (pageName) {
    // Guardar una referencia al documento actual.
    const oldDocument = await driver.findElement(By.tagName('html'));
  
    await driver.get(`${BASE_URL}/?bdd=${Date.now()}`);
  
    // Confirmar que Firefox cambió realmente de documento.
    await driver.wait(
      until.stalenessOf(oldDocument),
      20000
    );
  
    // Esperar el formulario del documento nuevo.
    await driver.wait(
      until.elementLocated(By.id('product_name')),
      20000
    );
  
    const loadError = await driver.executeAsyncScript(`
      const done = arguments[arguments.length - 1];
  
      function loadScript(id, src, callback) {
        const previous = document.getElementById(id);
  
        if (previous) {
          previous.remove();
        }
  
        const script = document.createElement('script');
        script.id = id;
        script.src = src + '?bdd=' + Date.now();
        script.onload = () => callback(null);
        script.onerror = () => callback('No se pudo cargar ' + src);
  
        document.body.appendChild(script);
      }
  
      function loadRestApi() {
        if (window.restApiReady === true) {
          done(null);
          return;
        }
  
        loadScript(
          'bdd-rest-api',
          '/js/rest_api.js',
          function (error) {
            if (error) {
              done(error);
              return;
            }
  
            const startedAt = Date.now();
  
            const timer = setInterval(function () {
              if (window.restApiReady === true) {
                clearInterval(timer);
                done(null);
              } else if (Date.now() - startedAt > 10000) {
                clearInterval(timer);
                done('rest_api.js no se inicializó');
              }
            }, 100);
          }
        );
      }
  
      if (typeof window.jQuery === 'function') {
        loadRestApi();
      } else {
        loadScript(
          'bdd-jquery',
          '/js/jquery-3.6.0.min.js',
          function (error) {
            if (error) {
              done(error);
              return;
            }
  
            loadRestApi();
          }
        );
      }
    `);
  
    if (loadError) {
      throw new Error(loadError);
    }
  });
  
  /**
   * Verifica que un texto no aparezca en la página.
   */
  Then('I should not see {string}', async function (text) {
    const pageSource = await driver.getPageSource();
  
    assert.ok(
      !pageSource.includes(text),
      `Expected not to see "${text}" on the page`
    );
  });
  
  /**
   * Escribe un valor en un campo, reintentando si el DOM cambia.
   */
  When(
    'I set the {string} to {string}',
    async function (fieldName, value) {
      const elementId =
        'product_' + fieldName.toLowerCase().replace(/ /g, '_');
  
      await driver.wait(async () => {
        try {
          const field = await driver.findElement(By.id(elementId));
  
          await driver.wait(
            until.elementIsVisible(field),
            5000
          );
  
          await field.clear();
          await field.sendKeys(value);
  
          const actualValue = await field.getAttribute('value');
          return actualValue === value;
        } catch (error) {
          return false;
        }
      }, 15000);
    }
  );
  
  /**
   * Selecciona una opción de un menú desplegable.
   */
  When(
    'I select {string} in the {string} dropdown',
    async function (value, dropdownName) {
      const elementId =
        'product_' + dropdownName.toLowerCase().replace(/ /g, '_');
  
      await driver.wait(async () => {
        try {
          const dropdownElement = await driver.findElement(
            By.id(elementId)
          );
  
          const select = new Select(dropdownElement);
          await select.selectByVisibleText(value);
  
          const selectedOption =
            await select.getFirstSelectedOption();
  
          return (await selectedOption.getText()) === value;
        } catch (error) {
          return false;
        }
      }, 15000);
    }
  );
  
  /**
   * Copia el valor de un campo.
   */
  When('I copy the {string} field', async function (fieldName) {
    const field = await getField(fieldName);
  
    this.copiedId = await field.getAttribute('value');
  
    assert.ok(
      this.copiedId,
      `Could not copy value from field "${fieldName}"`
    );
  });
  
  /**
   * Verifica que un campo esté vacío.
   */
  Then(
    'the {string} field should be empty',
    async function (fieldName) {
      const field = await getField(fieldName);
      const value = await field.getAttribute('value');
  
      assert.strictEqual(
        value,
        '',
        `Expected field "${fieldName}" to be empty, but it was "${value}"`
      );
    }
  );
  
  /**
   * Pega el valor previamente copiado.
   */
  When('I paste the {string} field', async function (fieldName) {
    assert.ok(
      this.copiedId,
      'No ID was copied to paste.'
    );
  
    const elementId =
      'product_' + fieldName.toLowerCase().replace(/ /g, '_');
  
    await driver.wait(async () => {
      try {
        const field = await driver.findElement(By.id(elementId));
  
        await field.clear();
        await field.sendKeys(this.copiedId);
  
        const actualValue = await field.getAttribute('value');
        return actualValue === this.copiedId;
      } catch (error) {
        return false;
      }
    }, 15000);
  });
  
  /**
   * Verifica el contenido de un campo.
   */
  Then(
    'I should see {string} in the {string} field',
    async function (expectedValue, fieldName) {
      const elementId =
        'product_' + fieldName.toLowerCase().replace(/ /g, '_');
  
      await driver.wait(async () => {
        try {
          const field = await driver.findElement(By.id(elementId));
          const actualValue = await field.getAttribute('value');
  
          return actualValue === expectedValue;
        } catch (error) {
          return false;
        }
      }, 15000);
  
      const field = await driver.findElement(By.id(elementId));
      const actualValue = await field.getAttribute('value');
  
      assert.strictEqual(
        actualValue,
        expectedValue,
        `Expected "${expectedValue}" in field "${fieldName}", but got "${actualValue}"`
      );
    }
  );
  
  /**
   * Verifica la opción seleccionada en un menú.
   */
  Then(
    'I should see {string} in the {string} dropdown',
    async function (expectedValue, dropdownName) {
      const elementId =
        'product_' + dropdownName.toLowerCase().replace(/ /g, '_');
  
      await driver.wait(async () => {
        try {
          const dropdown = await driver.findElement(By.id(elementId));
          const select = new Select(dropdown);
  
          const selectedOption =
            await select.getFirstSelectedOption();
  
          const actualValue = await selectedOption.getText();
  
          return actualValue === expectedValue;
        } catch (error) {
          return false;
        }
      }, 15000);
  
      const dropdown = await driver.findElement(By.id(elementId));
      const select = new Select(dropdown);
  
      const selectedOption =
        await select.getFirstSelectedOption();
  
      const actualValue = await selectedOption.getText();
  
      assert.strictEqual(
        actualValue,
        expectedValue,
        `Expected "${expectedValue}" in dropdown "${dropdownName}", but got "${actualValue}"`
      );
    }
  );
  
  /**
   * Cambia el contenido de un campo.
   */
  When(
    'I change {string} to {string}',
    async function (fieldName, newValue) {
      const elementId =
        'product_' + fieldName.toLowerCase().replace(/ /g, '_');
  
      await driver.wait(async () => {
        try {
          const field = await driver.findElement(By.id(elementId));
  
          await field.clear();
          await field.sendKeys(newValue);
  
          const actualValue = await field.getAttribute('value');
          return actualValue === newValue;
        } catch (error) {
          return false;
        }
      }, 15000);
    }
  );
  
  /**
   * Presiona un botón de la interfaz.
   */
  When('I press the {string} button', async function (buttonText) {
    const buttonId = buttonText.toLowerCase() + '-btn';
  
    await driver.wait(async () => {
      try {
        const buttons = await driver.findElements(By.id(buttonId));
        return buttons.length > 0;
      } catch (error) {
        return false;
      }
    }, 15000);
  
    await driver.executeScript(
      `
        const button = document.getElementById(arguments[0]);
        button.click();
      `,
      buttonId
    );
  
    await driver.sleep(500);
  });
  
  /**
   * Verifica que un texto aparezca en los resultados.
   */
  Then(
    'I should see {string} in the results',
    async function (text) {
      await driver.wait(async () => {
        try {
          const resultsContainer = await driver.findElement(
            By.id('search_results')
          );
  
          const resultsText =
            await resultsContainer.getText();
  
          return resultsText.includes(text);
        } catch (error) {
          return false;
        }
      }, 15000);
  
      const resultsContainer = await driver.findElement(
        By.id('search_results')
      );
  
      const resultsText = await resultsContainer.getText();
  
      assert.ok(
        resultsText.includes(text),
        `Expected to see "${text}" in search results.`
      );
    }
  );
  
  /**
   * Verifica que un texto no aparezca en los resultados.
   */
  Then(
    'I should not see {string} in the results',
    async function (text) {
      await driver.wait(async () => {
        try {
          const resultsContainer = await driver.findElement(
            By.id('search_results')
          );
  
          const resultsText =
            await resultsContainer.getText();
  
          return !resultsText.includes(text);
        } catch (error) {
          return false;
        }
      }, 15000);
  
      const resultsContainer = await driver.findElement(
        By.id('search_results')
      );
  
      const resultsText = await resultsContainer.getText();
  
      assert.ok(
        !resultsText.includes(text),
        `Expected not to see "${text}" in search results.`
      );
    }
  );
  
  /**
   * Espera hasta que aparezca un mensaje determinado.
   */
  Then(
    'I should see the message {string}',
    async function (expectedMessage) {
      await driver.wait(async () => {
        try {
          const messageElement = await driver.findElement(
            By.id('flash_message')
          );
  
          const actualMessage =
            await messageElement.getText();
  
          return actualMessage.includes(expectedMessage);
        } catch (error) {
          return false;
        }
      }, 30000);
  
      const messageElement = await driver.findElement(
        By.id('flash_message')
      );
  
      const actualMessage = await messageElement.getText();
  
      assert.ok(
        actualMessage.includes(expectedMessage),
        `Expected message "${expectedMessage}", but got "${actualMessage}"`
      );
    }
  );

  Then('I should see {string} in the title', async function (expectedTitle) {
    await driver.wait(
      until.titleContains(expectedTitle),
      15000
    );
  
    const actualTitle = await driver.getTitle();
  
    assert(
      actualTitle.includes(expectedTitle),
      `Expected title to contain "${expectedTitle}", but found "${actualTitle}"`
    );
  });