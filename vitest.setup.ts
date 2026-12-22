// Тесты должны быть герметичны: реальное окружение терминала (NO_COLOR,
// TERM=dumb) не должно влиять на палитры и бит. chalk читает env при импорте,
// поэтому setup-файл обязан отработать до загрузки ink.
process.env.FORCE_COLOR = '3';
delete process.env.NO_COLOR;
delete process.env.EVA_INK_REDUCED_MOTION;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
